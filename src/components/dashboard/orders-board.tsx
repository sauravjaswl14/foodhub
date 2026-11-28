"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { OrderDTO } from "@/lib/orders";
import type { Role } from "@/lib/enums";
import { ACTIVE_STATUSES, STATUS_META, nextStatuses } from "@/lib/orderFlow";
import { api, errMsg } from "@/lib/client/api";
import { toast } from "@/lib/client/stores";
import { money, timeAgo } from "@/lib/format";
import { useApp } from "../providers";
import { Empty, Spinner } from "../ui";

type Rider = { id: string; name: string };
type Resp = { items: OrderDTO[]; riders: Rider[] };

const ACTION_LABEL: Record<string, string> = {
  RECEIVED: "Accept order",
  PREPARING: "Start preparing",
  READY: "Mark ready",
  DISPATCHED: "Dispatch",
  DELIVERED: "Mark delivered",
  CANCELLED: "Cancel",
};

export function OrdersBoard({ role }: { role: Role }) {
  const { tenant } = useApp();
  const sym = tenant.currencySymbol;
  const [scope, setScope] = useState<"active" | "all">("active");
  const [data, setData] = useState<Resp | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api<Resp>(`/api/manage/orders?scope=${scope}`));
    } catch (e) {
      toast.error(errMsg(e));
    }
  }, [scope]);

  useEffect(() => {
    load();
    const t = setInterval(() => !document.hidden && load(), 5000);
    return () => clearInterval(t);
  }, [load]);

  async function move(o: OrderDTO, to: string) {
    if (to === "CANCELLED" && !confirm(`Cancel order ${o.number}?`)) return;
    setBusyId(o.id);
    try {
      await api(`/api/orders/${o.id}/status`, { method: "POST", body: { status: to } });
      toast.ok(`${o.number} → ${STATUS_META[to as keyof typeof STATUS_META].short}`);
      await load();
    } catch (e) {
      toast.error(errMsg(e));
      load();
    } finally {
      setBusyId(null);
    }
  }

  async function assign(o: OrderDTO, riderId: string) {
    try {
      await api(`/api/orders/${o.id}/assign`, { method: "POST", body: { riderId: riderId || null } });
      toast.ok(riderId ? "Rider assigned" : "Rider unassigned");
      await load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  if (!data) return <div className="grid place-items-center py-20"><Spinner /></div>;

  const columns = ACTIVE_STATUSES.map((s) => ({ status: s, orders: data.items.filter((o) => o.status === s) }));
  const history = data.items.filter((o) => !ACTIVE_STATUSES.includes(o.status));

  const Card = ({ o }: { o: OrderDTO }) => {
    const actions = nextStatuses(o.status, role);
    const canAssign = ["PLACED", "RECEIVED", "PREPARING", "READY"].includes(o.status);
    return (
      <motion.li layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} className="rounded-2xl border border-ink/10 bg-white p-4">
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-extrabold">{o.number}</span>
          <span className="text-xs text-moss">{timeAgo(o.createdAt)}</span>
        </div>
        <div className="text-sm text-moss">{o.customer.name} · {o.restaurant.name}</div>
        <ul className="mt-2 text-sm">
          {o.items.map((i) => (
            <li key={i.id}>{i.quantity}× {i.name}</li>
          ))}
        </ul>
        {o.notes && <p className="mt-2 rounded-lg bg-butter/60 px-2 py-1 text-xs">Note: {o.notes}</p>}
        <div className="mt-2 flex items-baseline justify-between text-sm">
          <span className="font-bold tabular-nums">{money(o.totalCents, sym)}</span>
          <span className="text-moss">{o.paymentMethod === "COD" ? "Cash" : "Card"}</span>
        </div>

        {canAssign && (
          <label className="mt-2 block text-xs text-moss">
            Rider
            <select className="input mt-1 !py-1.5 text-sm" value={o.rider?.id ?? ""} onChange={(e) => assign(o, e.target.value)}>
              <option value="">Any rider (open to claim)</option>
              {data.riders.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </label>
        )}
        {o.status === "DISPATCHED" && o.rider && <p className="mt-2 text-xs font-semibold">🛵 {o.rider.name} is delivering</p>}

        {actions.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {actions.map((to) => (
              <button
                key={to}
                disabled={busyId === o.id}
                onClick={() => move(o, to)}
                className={to === "CANCELLED" ? "btn-ghost btn-sm !border-red-300 !text-red-700 hover:!bg-red-50" : "btn-brand btn-sm"}
              >
                {ACTION_LABEL[to]}
              </button>
            ))}
          </div>
        )}
        {role === "OWNER" && o.status === "READY" && <p className="mt-2 text-xs text-moss">Waiting for a rider to pick this up.</p>}
      </motion.li>
    );
  };

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-3xl font-extrabold">Orders</h2>
          <p className="mt-1 text-moss">New orders appear here automatically. Move them along as the kitchen works.</p>
        </div>
        <div className="flex rounded-full border border-ink/20 bg-white p-1" role="group" aria-label="Order scope">
          {(["active", "all"] as const).map((s) => (
            <button key={s} aria-pressed={scope === s} onClick={() => setScope(s)} className={`rounded-full px-4 py-1.5 text-sm font-bold ${scope === s ? "bg-ink text-paper" : ""}`}>
              {s === "active" ? "In progress" : "Include history"}
            </button>
          ))}
        </div>
      </div>

      {data.items.length === 0 ? (
        <Empty emoji="🛎️" title="No orders yet">When customers order, they show up here in real time.</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {columns.map((c) => (
            <section key={c.status} className="rounded-3xl bg-ink/[0.04] p-3">
              <h3 className="mb-3 flex items-center justify-between px-1 font-extrabold">
                <span>{STATUS_META[c.status].emoji} {STATUS_META[c.status].short}</span>
                <span className="grid h-6 min-w-6 place-items-center rounded-full bg-ink px-1.5 text-xs text-paper">{c.orders.length}</span>
              </h3>
              <ul className="space-y-3">
                <AnimatePresence initial={false}>{c.orders.map((o) => <Card key={o.id} o={o} />)}</AnimatePresence>
              </ul>
            </section>
          ))}
        </div>
      )}

      {scope === "all" && history.length > 0 && (
        <section className="mt-8">
          <h3 className="mb-3 text-xl font-extrabold">History</h3>
          <div className="overflow-x-auto rounded-3xl border border-ink/10 bg-sheet">
            <table className="w-full min-w-[560px] text-left text-[15px]">
              <tbody>
                {history.map((o) => (
                  <tr key={o.id} className="border-b border-ink/5 last:border-0">
                    <td className="px-4 py-3 font-bold">{o.number}</td>
                    <td className="px-4 py-3">{o.customer.name}</td>
                    <td className="px-4 py-3 text-moss">{o.restaurant.name}</td>
                    <td className="px-4 py-3 tabular-nums">{money(o.totalCents, sym)}</td>
                    <td className="px-4 py-3">{STATUS_META[o.status].emoji} {STATUS_META[o.status].short}</td>
                    <td className="px-4 py-3 text-moss">{timeAgo(o.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
