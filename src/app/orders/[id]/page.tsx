import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePageUser, type Actor } from "@/lib/auth/session";
import { getTenant } from "@/lib/tenant";
import { ApiError } from "@/lib/api";
import { loadOrderForActor, serializeOrder } from "@/lib/orders";
import { OrderTracker } from "@/components/order-tracker";

export const metadata: Metadata = { title: "Track order" };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePageUser();
  const tenant = await getTenant();
  const actor: Actor = {
    id: user.id,
    role: (user.role === "SUPER_ADMIN" ? "ADMIN" : user.role) as Actor["role"],
    isSuper: user.role === "SUPER_ADMIN",
    tenantId: tenant.id,
    sid: "",
  };

  let order;
  try {
    order = await loadOrderForActor(actor, id); // same access rules as the API
  } catch (e) {
    if (e instanceof ApiError) notFound();
    throw e;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
      <Link href="/orders" className="text-sm font-semibold text-moss underline-offset-4 hover:underline">
        My orders
      </Link>
      <h1 className="mb-6 mt-2 text-4xl font-extrabold sm:text-5xl">Track your order</h1>
      <OrderTracker initial={serializeOrder(order)} canCancel={order.customerId === user.id} />
    </div>
  );
}
