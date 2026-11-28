"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { api, errMsg } from "@/lib/client/api";
import { toast } from "@/lib/client/stores";
import { money } from "@/lib/format";
import { ORDER_STATUSES } from "@/lib/enums";
import { STATUS_META } from "@/lib/orderFlow";
import { useApp } from "../providers";
import { Spinner } from "../ui";

type Stats = {
  activeOrders: number;
  todayOrders: number;
  todayRevenueCents: number;
  weekRevenueCents: number;
  byStatus: Record<string, number>;
  topItems: { name: string; emoji: string; sold: number }[];
  foodCount: number;
  restaurantCount: number;
  riderCount: number;
};

export function StatsPanel({ isAdmin }: { isAdmin: boolean }) {
  const { tenant } = useApp();
  const sym = tenant.currencySymbol;
  const [s, setS] = useState<Stats | null>(null);

  useEffect(() => {
    api<Stats>("/api/manage/stats").then(setS).catch((e) => toast.error(errMsg(e)));
  }, []);

  if (!s) return <div className="grid place-items-center py-20"><Spinner /></div>;

  const tiles = [
    { k: "Orders in progress", v: String(s.activeOrders) },
    { k: "Orders today", v: String(s.todayOrders) },
    { k: "Revenue today", v: money(s.todayRevenueCents, sym) },
    { k: "Revenue, last 7 days", v: money(s.weekRevenueCents, sym) },
  ];
  const maxStatus = Math.max(1, ...Object.values(s.byStatus));
  const maxSold = Math.max(1, ...s.topItems.map((t) => t.sold));

  return (
    <div className="space-y-8">
      <h2 className="text-3xl font-extrabold">Overview</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.k} className="rounded-3xl border border-ink/10 bg-sheet p-5">
            <div className="text-sm font-semibold text-moss">{t.k}</div>
            <div className="mt-1 text-3xl font-extrabold tabular-nums">{t.v}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-3xl border border-ink/10 bg-sheet p-6">
          <h3 className="mb-4 text-xl font-extrabold">Orders by status</h3>
          <ul className="space-y-3">
            {ORDER_STATUSES.map((st) => {
              const n = s.byStatus[st] ?? 0;
              return (
                <li key={st} className="flex items-center gap-3 text-sm">
                  <span className="w-28 shrink-0 font-semibold">{STATUS_META[st].emoji} {STATUS_META[st].short}</span>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-ink/10">
                    <motion.div className="h-full rounded-full bg-ink" initial={{ width: 0 }} animate={{ width: `${(n / maxStatus) * 100}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
                  </div>
                  <span className="w-8 text-right font-bold tabular-nums">{n}</span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="rounded-3xl border border-ink/10 bg-sheet p-6">
          <h3 className="mb-4 text-xl font-extrabold">Best sellers</h3>
          {s.topItems.length === 0 ? (
            <p className="text-moss">Sales will show up here after the first orders.</p>
          ) : (
            <ul className="space-y-3">
              {s.topItems.map((t) => (
                <li key={t.name} className="flex items-center gap-3 text-sm">
                  <span className="w-48 shrink-0 truncate font-semibold">{t.emoji} {t.name}</span>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-ink/10">
                    <motion.div className="h-full rounded-full bg-brand" initial={{ width: 0 }} animate={{ width: `${(t.sold / maxSold) * 100}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
                  </div>
                  <span className="w-8 text-right font-bold tabular-nums">{t.sold}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <p className="text-moss">
        {s.restaurantCount} restaurants · {s.foodCount} dishes{isAdmin ? ` · ${s.riderCount} active riders` : ""}
      </p>
    </div>
  );
}
