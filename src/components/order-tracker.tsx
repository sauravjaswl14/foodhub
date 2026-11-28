"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { OrderDTO } from "@/lib/orders";
import { ACTIVE_STATUSES, STATUS_META, TRACK_STEPS } from "@/lib/orderFlow";
import { curvedPath, etaMinutes, haversineKm } from "@/lib/geo";
import { api, errMsg } from "@/lib/client/api";
import { toast } from "@/lib/client/stores";
import { clock, money, timeAgo } from "@/lib/format";
import { useApp } from "./providers";
import { Map, type MapLine, type MapMarker } from "./map";

type RiderPos = { lat: number; lng: number; heading: number; speedKmh: number | null; updatedAt: string };
type TrackResponse = { order: OrderDTO; rider: RiderPos | null; serverTime: string };

const POLL_MS = 3500;

export function OrderTracker({ initial, canCancel }: { initial: OrderDTO; canCancel: boolean }) {
  const { tenant } = useApp();
  const sym = tenant.currencySymbol;
  const [order, setOrder] = useState(initial);
  const [rider, setRider] = useState<RiderPos | null>(null);
  const [live, setLive] = useState(true);
  const [busy, setBusy] = useState(false);
  const prevStatus = useRef(initial.status);
  const active = ACTIVE_STATUSES.includes(order.status);

  const poll = useCallback(async () => {
    try {
      const res = await api<TrackResponse>(`/api/orders/${initial.id}/track`);
      setOrder(res.order);
      setRider(res.rider);
      setLive(true);
      if (res.order.status !== prevStatus.current) {
        prevStatus.current = res.order.status;
        toast.info(`${STATUS_META[res.order.status].emoji} ${STATUS_META[res.order.status].label}`);
      }
    } catch {
      setLive(false);
    }
  }, [initial.id]);

  // poll while the order is in flight; pause when the tab is hidden, catch up when it returns
  useEffect(() => {
    if (!active) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const loop = async () => {
      if (!document.hidden) await poll();
      if (!stopped) timer = setTimeout(loop, POLL_MS);
    };
    loop();
    const onVis = () => !document.hidden && poll();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [active, poll]);

  async function cancel() {
    if (!confirm("Cancel this order?")) return;
    setBusy(true);
    try {
      const res = await api<{ order: OrderDTO }>(`/api/orders/${order.id}/status`, { method: "POST", body: { status: "CANCELLED" } });
      setOrder(res.order);
      toast.info("Order cancelled");
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  const dest = useMemo(() => ({ lat: order.lat, lng: order.lng }), [order.lat, order.lng]);
  const origin = useMemo(() => ({ lat: order.restaurant.lat, lng: order.restaurant.lng }), [order.restaurant.lat, order.restaurant.lng]);

  const markers: MapMarker[] = useMemo(() => {
    const m: MapMarker[] = [
      { id: "restaurant", lat: origin.lat, lng: origin.lng, emoji: order.restaurant.emoji, label: order.restaurant.name },
      { id: "home", lat: dest.lat, lng: dest.lng, emoji: "🏠", label: "You" },
    ];
    if (rider && order.status === "DISPATCHED") m.push({ id: "rider", lat: rider.lat, lng: rider.lng, emoji: "🛵", label: order.rider?.name ?? "Rider", rider: true });
    return m;
  }, [origin, dest, rider, order.restaurant.emoji, order.restaurant.name, order.status, order.rider?.name]);

  const lines: MapLine[] = useMemo(() => {
    const from = rider && order.status === "DISPATCHED" ? { lat: rider.lat, lng: rider.lng } : origin;
    return [{ id: "route", dashed: true, points: curvedPath(from, dest, 40).map((p) => [p.lat, p.lng] as [number, number]) }];
  }, [rider, order.status, origin, dest]);

  const onTheRoad = order.status === "DISPATCHED" && !!rider;
  const eta = onTheRoad ? etaMinutes(rider!, dest, Math.max(18, rider!.speedKmh ?? 24)) : order.etaMinutes;
  const distKm = onTheRoad ? haversineKm(rider!, dest) : null;
  const meta = STATUS_META[order.status];
  const stepIndex = TRACK_STEPS.indexOf(order.status);
  const cancelled = order.status === "CANCELLED";

  return (
    <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
      <div className="space-y-6">
        {/* headline status */}
        <section className="rounded-[2rem] bg-butter p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-ink/70">Order {order.number}</p>
              <AnimatePresence mode="wait">
                <motion.h2
                  key={order.status}
                  initial={{ y: 16, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -16, opacity: 0 }}
                  className="mt-1 text-4xl font-extrabold sm:text-5xl"
                >
                  {meta.emoji} {meta.label}
                </motion.h2>
              </AnimatePresence>
              <p className="mt-2 text-lg text-ink/80">{meta.desc}</p>
            </div>
            {active && (
              <div className="shrink-0 rounded-3xl bg-ink px-5 py-3 text-center text-paper">
                <div className="text-3xl font-extrabold tabular-nums leading-none">{eta}</div>
                <div className="mt-1 text-xs font-semibold text-paper/70">min away</div>
              </div>
            )}
          </div>

          {!cancelled && (
            <ol className="mt-8 grid grid-cols-6 gap-1" aria-label="Order progress">
              {TRACK_STEPS.map((s, i) => {
                const done = i < stepIndex || order.status === "DELIVERED";
                const current = i === stepIndex && order.status !== "DELIVERED";
                return (
                  <li key={s} className="min-w-0" aria-current={current ? "step" : undefined}>
                    <div className="relative h-2 overflow-hidden rounded-full bg-ink/15">
                      <motion.div className="absolute inset-0 origin-left rounded-full bg-ink" initial={false} animate={{ scaleX: done ? 1 : current ? 0.5 : 0 }} transition={{ type: "spring", stiffness: 160, damping: 24 }} />
                    </div>
                    <div className={`mt-2 truncate text-[11px] font-bold sm:text-xs ${done || current ? "text-ink" : "text-ink/45"}`}>
                      {current && <span className="mr-1 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-brand align-middle" aria-hidden />}
                      {STATUS_META[s].short}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {/* map */}
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xl font-extrabold">
              {onTheRoad ? "Your rider is on the way" : order.status === "DELIVERED" ? "Delivered to" : "Delivery route"}
            </h3>
            {active && (
              <span className={`chip ${live ? "" : "!border-red-300 !text-red-700"}`}>
                <span className={`h-2 w-2 rounded-full ${live ? "animate-pulse bg-leaf" : "bg-red-500"}`} />
                {live ? (onTheRoad && rider ? `Live · updated ${timeAgo(rider.updatedAt)}` : "Live") : "Reconnecting…"}
              </span>
            )}
          </div>
          <Map center={[dest.lat, dest.lng]} zoom={14} markers={markers} lines={lines} fitKey={`${order.id}:${onTheRoad}`} className="!h-[22rem] sm:!h-[26rem]" />
          {onTheRoad && distKm != null && (
            <p className="mt-2 text-sm text-moss">
              {distKm < 0.1 ? "Arriving now" : `${distKm.toFixed(1)} km to go`}
              {rider!.speedKmh ? ` · ${Math.round(rider!.speedKmh)} km/h` : ""}
            </p>
          )}
          {!onTheRoad && active && (
            <p className="mt-2 text-sm text-moss">The rider appears on the map as soon as they pick up your order.</p>
          )}
        </section>
      </div>

      <aside className="space-y-6">
        {order.rider && (order.status === "DISPATCHED" || order.status === "DELIVERED") && (
          <section className="panel flex items-center gap-4 p-5">
            <div className="grid h-14 w-14 place-items-center rounded-full bg-brand text-2xl text-on-brand">🛵</div>
            <div className="min-w-0 flex-1">
              <div className="text-sm text-moss">Your rider</div>
              <div className="truncate text-lg font-extrabold">{order.rider.name}</div>
            </div>
            {order.rider.phone && (
              <a href={`tel:${order.rider.phone}`} className="btn-ghost btn-sm">
                Call
              </a>
            )}
          </section>
        )}

        <section className="panel p-5">
          <h3 className="text-xl font-extrabold">Timeline</h3>
          <ol className="mt-4 space-y-4">
            {[...order.events].reverse().map((e, i) => (
              <li key={e.id} className="flex gap-3">
                <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm ${i === 0 ? "bg-ink text-paper" : "bg-ink/10"}`}>{STATUS_META[e.status].emoji}</span>
                <div>
                  <div className="font-bold leading-tight">{STATUS_META[e.status].label}</div>
                  <div className="text-sm text-moss">
                    {clock(e.createdAt)}
                    {e.note && e.note !== "Order placed" ? ` · ${e.note}` : ""}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="panel p-5">
          <h3 className="text-xl font-extrabold">{order.restaurant.name}</h3>
          <ul className="mt-3 space-y-2">
            {order.items.map((i) => (
              <li key={i.id} className="flex items-baseline gap-2">
                <span aria-hidden>{i.emoji}</span>
                <span>
                  {i.quantity} × {i.name}
                </span>
                <span className="leader" />
                <span className="tabular-nums">{money(i.unitPriceCents * i.quantity, sym)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-1 border-t border-ink/10 pt-3 text-[15px]">
            <Row k="Delivery" v={money(order.deliveryFeeCents, sym)} />
            <Row k="Tax" v={money(order.taxCents, sym)} />
            <div className="flex items-baseline justify-between pt-1 text-lg font-extrabold">
              <dt>Total</dt>
              <dd className="tabular-nums">{money(order.totalCents, sym)}</dd>
            </div>
            <div className="text-sm text-moss">
              {order.paymentMethod === "COD" ? "Pay on delivery" : "Card"} · {order.paymentStatus.toLowerCase()}
            </div>
          </dl>
          <div className="mt-4 border-t border-ink/10 pt-3 text-sm">
            <div className="font-bold">Delivering to</div>
            <div className="text-moss">{order.address}</div>
            {order.notes && <div className="mt-1 text-moss">Note: {order.notes}</div>}
          </div>
          {canCancel && order.status === "PLACED" && (
            <button className="btn-ghost mt-4 w-full !border-red-300 !text-red-700 hover:!bg-red-50" disabled={busy} onClick={cancel}>
              Cancel order
            </button>
          )}
        </section>

        <Link href="/orders" className="block text-center text-sm font-bold underline underline-offset-4">
          All my orders
        </Link>
      </aside>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <dt>{k}</dt>
      <span className="leader" />
      <dd className="tabular-nums">{v}</dd>
    </div>
  );
}
