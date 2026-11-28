"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { api, ApiClientError, errMsg } from "@/lib/client/api";
import { cartSubtotal, toast, useCart, useMounted } from "@/lib/client/stores";
import { money } from "@/lib/format";
import { useApp } from "./providers";
import { Map } from "./map";
import { Empty, Plate } from "./ui";

export function CheckoutForm({ defaultPhone }: { defaultPhone: string | null }) {
  const { tenant } = useApp();
  const router = useRouter();
  const mounted = useMounted();
  const { lines, clear, setQty, remove } = useCart();
  const sym = tenant.currencySymbol;

  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState(defaultPhone ?? "");
  const [notes, setNotes] = useState("");
  const [pay, setPay] = useState<"COD" | "CARD">("COD");
  const [pin, setPin] = useState<[number, number]>([tenant.centerLat, tenant.centerLng]);
  const [fitKey, setFitKey] = useState("start");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sub = cartSubtotal(lines);
  const tax = Math.round((sub * tenant.taxRateBp) / 10000);
  const total = sub + tenant.deliveryFeeCents + tax;
  const markers = useMemo(() => [{ id: "pin", lat: pin[0], lng: pin[1], emoji: "📍", label: "Deliver here" }], [pin]);

  function locate() {
    if (!navigator.geolocation) return toast.error("Your browser can't share its location");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setPin([p.coords.latitude, p.coords.longitude]);
        setFitKey(`gps-${Date.now()}`);
        toast.ok("Pinned your location");
      },
      () => toast.error("Location permission was denied. Tap the map to drop a pin instead."),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  async function place(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ order: { id: string; number: string } }>("/api/orders", {
        method: "POST",
        body: {
          items: lines.map((l) => ({ foodId: l.foodId, quantity: l.quantity })),
          address,
          lat: pin[0],
          lng: pin[1],
          phone,
          notes,
          paymentMethod: pay,
        },
      });
      clear();
      toast.ok(`Order ${res.order.number} placed`);
      router.push(`/orders/${res.order.id}`);
    } catch (err) {
      setError(errMsg(err));
      if (err instanceof ApiClientError && err.status === 409) toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!mounted) return <div className="h-96" />;
  if (lines.length === 0) {
    return (
      <Empty emoji="🥡" title="Your cart is empty">
        Add something from the menu, then come back to check out.
        <div className="mt-4">
          <Link href="/menu" className="btn-brand">Browse the menu</Link>
        </div>
      </Empty>
    );
  }

  return (
    <form onSubmit={place} className="grid gap-8 lg:grid-cols-[1.25fr_0.75fr]">
      <div className="space-y-8">
        <section className="panel p-6">
          <h2 className="mb-4 text-2xl font-extrabold">Where should we bring it?</h2>
          <label className="label" htmlFor="addr">Delivery address</label>
          <textarea id="addr" required minLength={5} rows={2} className="input" placeholder="Flat, building, street, landmark" value={address} onChange={(e) => setAddress(e.target.value)} />

          <div className="mb-2 mt-5 flex flex-wrap items-center justify-between gap-2">
            <span className="label !mb-0">Drop a pin so the rider finds you</span>
            <button type="button" className="btn-ghost btn-sm" onClick={locate}>Use my location</button>
          </div>
          <Map center={pin} zoom={14} markers={markers} fitKey={fitKey} onPick={(lat, lng) => setPin([lat, lng])} />
          <p className="mt-2 text-sm text-moss">Tap the map to move the pin.</p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="phone">Phone</label>
              <input id="phone" type="tel" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="For the rider to call" />
            </div>
            <div>
              <label className="label" htmlFor="notes">Note for the kitchen or rider</label>
              <input id="notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Gate code, no onions…" maxLength={300} />
            </div>
          </div>
        </section>

        <section className="panel p-6">
          <h2 className="mb-4 text-2xl font-extrabold">Payment</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {([
              ["COD", "Pay on delivery", "Cash or card to the rider"],
              ["CARD", "Card (demo)", "Simulated — no real charge"],
            ] as const).map(([v, t, d]) => (
              <label key={v} className={`flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 transition ${pay === v ? "border-ink bg-butter/50" : "border-ink/15 hover:border-ink/40"}`}>
                <input type="radio" name="pay" className="mt-1 accent-[#10281C]" checked={pay === v} onChange={() => setPay(v)} />
                <span>
                  <span className="block font-bold">{t}</span>
                  <span className="text-sm text-moss">{d}</span>
                </span>
              </label>
            ))}
          </div>
        </section>
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="panel p-6">
          <h2 className="text-2xl font-extrabold">Your order</h2>
          <p className="mb-3 text-sm text-moss">from {lines[0].restaurantName}</p>
          <ul className="divide-y divide-ink/10">
            {lines.map((l) => (
              <li key={l.foodId} className="flex items-center gap-3 py-3">
                <Plate emoji={l.emoji} image={l.image} size={44} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold">{l.name}</div>
                  <div className="flex items-center gap-2 text-sm text-moss">
                    <button type="button" className="h-6 w-6 rounded-full border border-ink/20" aria-label={`Fewer ${l.name}`} onClick={() => setQty(l.foodId, l.quantity - 1)}>−</button>
                    <span className="w-4 text-center font-bold text-ink">{l.quantity}</span>
                    <button type="button" className="h-6 w-6 rounded-full border border-ink/20" aria-label={`More ${l.name}`} onClick={() => setQty(l.foodId, l.quantity + 1)}>+</button>
                    <button type="button" className="ml-2 underline" onClick={() => remove(l.foodId)}>Remove</button>
                  </div>
                </div>
                <div className="font-bold tabular-nums">{money(l.priceCents * l.quantity, sym)}</div>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-1.5 border-t border-ink/10 pt-4 text-[15px]">
            <Line k="Subtotal" v={money(sub, sym)} />
            <Line k="Delivery" v={money(tenant.deliveryFeeCents, sym)} />
            <Line k="Tax" v={money(tax, sym)} />
            <div className="flex items-baseline justify-between pt-2 text-xl font-extrabold">
              <dt>Total</dt>
              <dd className="tabular-nums">{money(total, sym)}</dd>
            </div>
          </dl>
          {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}
          <button className="btn-brand mt-5 w-full !py-3.5 text-base" disabled={busy}>
            {busy ? "Placing order…" : `Place order · ${money(total, sym)}`}
          </button>
        </div>
      </aside>
    </form>
  );
}

function Line({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <dt>{k}</dt>
      <span className="leader" />
      <dd className="tabular-nums">{v}</dd>
    </div>
  );
}
