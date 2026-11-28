"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { OrderDTO } from "@/lib/orders";
import { api, errMsg } from "@/lib/client/api";
import { toast } from "@/lib/client/stores";
import { bearing, curvedPath, haversineKm, type LatLng } from "@/lib/geo";
import { money, timeAgo } from "@/lib/format";
import { useApp } from "../providers";
import { Map, type MapLine, type MapMarker } from "../map";
import { Empty, Spinner } from "../ui";

type Jobs = { available: OrderDTO[]; mine: OrderDTO[]; deliveredToday: number; location: LatLng | null };

const SIM_STEP_MS = 1500;
const SIM_SPEED_KMH = 26;

export function RiderConsole() {
  const { tenant } = useApp();
  const sym = tenant.currencySymbol;
  const [jobs, setJobs] = useState<Jobs | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pos, setPos] = useState<LatLng | null>(null);
  const [gps, setGps] = useState(false);
  const [simulating, setSimulating] = useState(false);

  const lastSent = useRef(0);
  const watchId = useRef<number | null>(null);
  const simTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    try {
      const j = await api<Jobs>("/api/rider/jobs");
      setJobs(j);
      setPos((p) => p ?? j.location);
    } catch (e) {
      toast.error(errMsg(e));
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => !document.hidden && load(), 5000);
    return () => clearInterval(t);
  }, [load]);

  const send = useCallback(async (p: LatLng, heading?: number, speedKmh?: number) => {
    setPos(p);
    try {
      await api("/api/rider/location", { method: "POST", body: { lat: p.lat, lng: p.lng, heading, speedKmh } });
    } catch {
      /* a dropped ping is fine – the next one follows in a moment */
    }
  }, []);

  // ---- real GPS ----
  function toggleGps() {
    if (gps) {
      if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
      setGps(false);
      toast.info("Stopped sharing your location");
      return;
    }
    if (!navigator.geolocation) return toast.error("This device can't share its location");
    stopSim();
    watchId.current = navigator.geolocation.watchPosition(
      (p) => {
        const now = Date.now();
        if (now - lastSent.current < 3000) return;
        lastSent.current = now;
        send({ lat: p.coords.latitude, lng: p.coords.longitude }, p.coords.heading ?? undefined, p.coords.speed != null ? p.coords.speed * 3.6 : undefined);
      },
      () => {
        toast.error("Location permission was denied. Use “Simulate ride” to demo tracking.");
        setGps(false);
      },
      { enableHighAccuracy: true, maximumAge: 2000 },
    );
    setGps(true);
    toast.ok("Sharing your live location with customers");
  }

  // ---- simulated ride along a curved path to the customer ----
  function stopSim() {
    if (simTimer.current) clearInterval(simTimer.current);
    simTimer.current = null;
    setSimulating(false);
  }

  function startSim(o: OrderDTO) {
    if (watchId.current != null) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
      setGps(false);
    }
    stopSim();
    const from: LatLng = pos ?? { lat: o.restaurant.lat, lng: o.restaurant.lng };
    const to: LatLng = { lat: o.lat, lng: o.lng };
    const km = haversineKm(from, to);
    const stepKm = (SIM_SPEED_KMH * SIM_STEP_MS) / 3_600_000;
    const steps = Math.max(8, Math.min(240, Math.ceil(km / stepKm)));
    const path = curvedPath(from, to, steps);
    let i = 0;
    setSimulating(true);
    toast.info(`Simulating a ${km.toFixed(1)} km ride`);
    simTimer.current = setInterval(() => {
      const p = path[Math.min(i, path.length - 1)];
      const next = path[Math.min(i + 1, path.length - 1)];
      send(p, bearing(p, next), SIM_SPEED_KMH + Math.sin(i / 3) * 3);
      if (i >= path.length - 1) {
        stopSim();
        toast.ok("You've arrived. Mark the order delivered.");
      }
      i++;
    }, SIM_STEP_MS);
  }

  useEffect(
    () => () => {
      if (simTimer.current) clearInterval(simTimer.current);
      if (watchId.current != null) navigator.geolocation?.clearWatch(watchId.current);
    },
    [],
  );

  async function move(o: OrderDTO, to: "DISPATCHED" | "DELIVERED") {
    setBusyId(o.id);
    try {
      await api(`/api/orders/${o.id}/status`, { method: "POST", body: { status: to } });
      if (to === "DELIVERED") stopSim();
      toast.ok(to === "DISPATCHED" ? "Picked up. Customer can now see you on the map." : "Delivered. Nice work!");
      await load();
    } catch (e) {
      toast.error(errMsg(e));
      load();
    } finally {
      setBusyId(null);
    }
  }

  const active = jobs?.mine.find((o) => o.status === "DISPATCHED") ?? null;
  const markers: MapMarker[] = useMemo(() => {
    const m: MapMarker[] = [];
    if (pos) m.push({ id: "me", lat: pos.lat, lng: pos.lng, emoji: "🛵", label: "You", rider: true });
    if (active) {
      m.push({ id: "dest", lat: active.lat, lng: active.lng, emoji: "🏠", label: active.customer.name });
    } else {
      jobs?.available.slice(0, 6).forEach((o) => m.push({ id: `r-${o.id}`, lat: o.restaurant.lat, lng: o.restaurant.lng, emoji: o.restaurant.emoji, label: o.restaurant.name }));
    }
    return m;
  }, [pos, active, jobs?.available]);
  const lines: MapLine[] = useMemo(() => {
    if (!active || !pos) return [];
    return [{ id: "route", dashed: true, points: curvedPath(pos, { lat: active.lat, lng: active.lng }, 40).map((p) => [p.lat, p.lng] as [number, number]) }];
  }, [active, pos]);

  if (!jobs) return <div className="grid place-items-center py-24"><Spinner /></div>;

  const Job = ({ o, mine }: { o: OrderDTO; mine?: boolean }) => {
    const toRestaurant = pos ? haversineKm(pos, { lat: o.restaurant.lat, lng: o.restaurant.lng }) : null;
    const trip = haversineKm({ lat: o.restaurant.lat, lng: o.restaurant.lng }, { lat: o.lat, lng: o.lng });
    return (
      <li className="rounded-3xl border border-ink/10 bg-sheet p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-sm text-moss">{o.number} · {timeAgo(o.createdAt)}</div>
            <div className="text-xl font-extrabold">{o.restaurant.emoji} {o.restaurant.name}</div>
          </div>
          <div className="text-right">
            <div className="font-extrabold tabular-nums">{money(o.deliveryFeeCents, sym)}</div>
            <div className="text-xs text-moss">delivery fee</div>
          </div>
        </div>
        <dl className="mt-3 space-y-1 text-[15px]">
          <div><dt className="inline font-semibold">Pick up: </dt><dd className="inline text-moss">{o.restaurant.address}{toRestaurant != null && ` (${toRestaurant.toFixed(1)} km away)`}</dd></div>
          <div><dt className="inline font-semibold">Drop off: </dt><dd className="inline text-moss">{o.address} ({trip.toFixed(1)} km trip)</dd></div>
          {o.customer.phone && <div><dt className="inline font-semibold">Customer: </dt><dd className="inline"><a className="underline" href={`tel:${o.customer.phone}`}>{o.customer.name} · {o.customer.phone}</a></dd></div>}
          {o.notes && <div className="rounded-lg bg-butter/60 px-2 py-1 text-sm">Note: {o.notes}</div>}
          {o.paymentMethod === "COD" && <div className="font-semibold">Collect {money(o.totalCents, sym)} in cash</div>}
        </dl>
        <div className="mt-4 flex flex-wrap gap-2">
          {o.status === "READY" && (
            <button className="btn-brand" disabled={busyId === o.id} onClick={() => move(o, "DISPATCHED")}>
              {mine ? "I've picked it up" : "Take this delivery"}
            </button>
          )}
          {o.status === "DISPATCHED" && (
            <>
              <button className="btn-brand" disabled={busyId === o.id} onClick={() => move(o, "DELIVERED")}>Mark delivered</button>
              {simulating ? (
                <button className="btn-ghost" onClick={stopSim}>Stop simulation</button>
              ) : (
                <button className="btn-ghost" onClick={() => startSim(o)}>Simulate ride</button>
              )}
            </>
          )}
        </div>
      </li>
    );
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1fr]">
      <div className="space-y-8">
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-[2rem] bg-butter p-6">
          <div>
            <div className="text-sm font-semibold text-ink/70">Delivered today</div>
            <div className="text-5xl font-extrabold tabular-nums">{jobs.deliveredToday}</div>
          </div>
          <div className="flex flex-col items-end gap-2">
            <button onClick={toggleGps} aria-pressed={gps} className={gps ? "btn-ink" : "btn-brand"}>
              {gps ? "Sharing live location" : "Share my live location"}
            </button>
            <span className="text-xs text-ink/70">
              {pos ? `Last position ${pos.lat.toFixed(4)}, ${pos.lng.toFixed(4)}` : "No position yet"}
            </span>
          </div>
        </section>

        <section>
          <h2 className="mb-3 text-2xl font-extrabold">Your deliveries</h2>
          {jobs.mine.length === 0 ? (
            <Empty emoji="🛵" title="No active deliveries">Take one from the list below when an order is ready.</Empty>
          ) : (
            <ul className="space-y-3">{jobs.mine.map((o) => <Job key={o.id} o={o} mine />)}</ul>
          )}
        </section>

        <section>
          <h2 className="mb-3 text-2xl font-extrabold">Ready for pickup</h2>
          {jobs.available.length === 0 ? (
            <Empty emoji="⏳" title="Nothing waiting">New orders appear here the moment a kitchen marks them ready.</Empty>
          ) : (
            <ul className="space-y-3">{jobs.available.map((o) => <Job key={o.id} o={o} />)}</ul>
          )}
        </section>
      </div>

      <div className="lg:sticky lg:top-24 lg:self-start">
        <Map center={pos ? [pos.lat, pos.lng] : [tenant.centerLat, tenant.centerLng]} zoom={14} markers={markers} lines={lines} fitKey={`${active?.id ?? "none"}:${jobs.available.length}`} className="!h-[28rem]" />
        <p className="mt-3 text-sm text-moss">
          Customers see your position on their tracking page while an order is out for delivery. No GPS handy? Use <strong>Simulate ride</strong> to demo it.
        </p>
      </div>
    </div>
  );
}
