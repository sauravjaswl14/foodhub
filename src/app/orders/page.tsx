import type { Metadata } from "next";
import Link from "next/link";
import { requirePageUser } from "@/lib/auth/session";
import { getTenant } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { orderInclude, serializeOrder } from "@/lib/orders";
import { ACTIVE_STATUSES, STATUS_META } from "@/lib/orderFlow";
import { money, timeAgo } from "@/lib/format";
import { Empty } from "@/components/ui";

export const metadata: Metadata = { title: "My orders" };

export default async function OrdersPage() {
  const user = await requirePageUser();
  const tenant = await getTenant();
  const rows = await prisma.order.findMany({
    where: { tenantId: tenant.id, customerId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: orderInclude,
  });
  const orders = rows.map(serializeOrder);
  const active = orders.filter((o) => ACTIVE_STATUSES.includes(o.status));
  const past = orders.filter((o) => !ACTIVE_STATUSES.includes(o.status));

  const Card = ({ o }: { o: (typeof orders)[number] }) => (
    <Link
      href={`/orders/${o.id}`}
      className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-3xl border border-ink/10 bg-sheet p-5 transition hover:-translate-y-0.5 hover:shadow-lift"
    >
      <div className="grid h-14 w-14 place-items-center rounded-full bg-butter text-2xl">{o.restaurant.emoji}</div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-lg font-extrabold">{o.restaurant.name}</div>
        <div className="truncate text-sm text-moss">
          {o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}
        </div>
        <div className="text-sm text-moss">{o.number} · {timeAgo(o.createdAt)}</div>
      </div>
      <div className="text-right">
        <div className="font-extrabold tabular-nums">{money(o.totalCents, tenant.currencySymbol)}</div>
        <span className={`chip mt-1 ${ACTIVE_STATUSES.includes(o.status) ? "!border-brand !bg-brand/15" : ""}`}>
          {STATUS_META[o.status].emoji} {STATUS_META[o.status].short}
        </span>
      </div>
    </Link>
  );

  return (
    <div className="mx-auto max-w-4xl px-4 pt-10 sm:px-6">
      <h1 className="text-5xl font-extrabold">My orders</h1>
      {orders.length === 0 ? (
        <div className="mt-8">
          <Empty emoji="🧾" title="No orders yet">
            When you place one, you can follow it here from kitchen to doorstep.
            <div className="mt-4">
              <Link href="/menu" className="btn-brand">Browse the menu</Link>
            </div>
          </Empty>
        </div>
      ) : (
        <>
          {active.length > 0 && (
            <section className="mt-8">
              <h2 className="mb-3 text-xl font-extrabold">In progress</h2>
              <div className="space-y-3">{active.map((o) => <Card key={o.id} o={o} />)}</div>
            </section>
          )}
          {past.length > 0 && (
            <section className="mt-10">
              <h2 className="mb-3 text-xl font-extrabold">Past orders</h2>
              <div className="space-y-3">{past.map((o) => <Card key={o.id} o={o} />)}</div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
