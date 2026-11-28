import "server-only";
import { randomBytes } from "crypto";
import { prisma } from "./db";
import { ApiError } from "./api";
import type { Actor } from "./auth/session";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function orderNumber(prefix: string) {
  const bytes = randomBytes(6);
  let s = "";
  for (const b of bytes) s += ALPHABET[b % ALPHABET.length];
  return `${prefix.slice(0, 2).toUpperCase()}-${s}`;
}

export const orderInclude = {
  items: true,
  restaurant: { select: { id: true, name: true, emoji: true, lat: true, lng: true, address: true, ownerId: true } },
  rider: { select: { id: true, name: true, phone: true } },
  customer: { select: { id: true, name: true, phone: true } },
  events: { orderBy: { createdAt: "asc" as const } },
} as const;

/** Loads an order and checks that this actor may see it. Unauthorised access looks like a 404. */
export async function loadOrderForActor(actor: Actor, id: string) {
  const order = await prisma.order.findFirst({ where: { id, tenantId: actor.tenantId }, include: orderInclude });
  if (!order) throw new ApiError(404, "Order not found");

  const allowed =
    actor.role === "ADMIN" ||
    (actor.role === "CUSTOMER" && order.customerId === actor.id) ||
    (actor.role === "OWNER" && order.restaurant.ownerId === actor.id) ||
    (actor.role === "RIDER" && (order.riderId === actor.id || (order.status === "READY" && !order.riderId)));
  if (!allowed) throw new ApiError(404, "Order not found");
  return order;
}

export type LoadedOrder = Awaited<ReturnType<typeof loadOrderForActor>>;

export function serializeOrder(o: LoadedOrder) {
  return {
    id: o.id,
    number: o.number,
    status: o.status,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    subtotalCents: o.subtotalCents,
    deliveryFeeCents: o.deliveryFeeCents,
    taxCents: o.taxCents,
    totalCents: o.totalCents,
    address: o.address,
    lat: o.lat,
    lng: o.lng,
    phone: o.phone,
    notes: o.notes,
    etaMinutes: o.etaMinutes,
    createdAt: o.createdAt.toISOString(),
    deliveredAt: o.deliveredAt?.toISOString() ?? null,
    items: o.items.map((i) => ({ id: i.id, name: i.name, emoji: i.emoji, unitPriceCents: i.unitPriceCents, quantity: i.quantity })),
    restaurant: {
      id: o.restaurant.id,
      name: o.restaurant.name,
      emoji: o.restaurant.emoji,
      lat: o.restaurant.lat,
      lng: o.restaurant.lng,
      address: o.restaurant.address,
    },
    rider: o.rider ? { id: o.rider.id, name: o.rider.name, phone: o.rider.phone } : null,
    customer: { id: o.customer.id, name: o.customer.name, phone: o.customer.phone },
    events: o.events.map((e) => ({ id: e.id, status: e.status, note: e.note, createdAt: e.createdAt.toISOString() })),
  };
}

export type OrderDTO = ReturnType<typeof serializeOrder>;
