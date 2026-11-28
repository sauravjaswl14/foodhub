// Shared by server (enforcement) and client (button visibility). No server imports here.
import type { OrderStatus, Role } from "./enums";

export const TRACK_STEPS: OrderStatus[] = ["PLACED", "RECEIVED", "PREPARING", "READY", "DISPATCHED", "DELIVERED"];

export const STATUS_META: Record<OrderStatus, { label: string; short: string; desc: string; emoji: string }> = {
  PLACED: { label: "Order placed", short: "Placed", desc: "Waiting for the restaurant to accept", emoji: "🧾" },
  RECEIVED: { label: "Order received", short: "Received", desc: "The restaurant accepted your order", emoji: "✅" },
  PREPARING: { label: "Being prepared", short: "Preparing", desc: "The kitchen is cooking your food", emoji: "👨‍🍳" },
  READY: { label: "Ready for pickup", short: "Ready", desc: "Packed and waiting for a rider", emoji: "📦" },
  DISPATCHED: { label: "Out for delivery", short: "On the way", desc: "Your rider is heading to you", emoji: "🛵" },
  DELIVERED: { label: "Delivered", short: "Delivered", desc: "Enjoy your meal!", emoji: "🎉" },
  CANCELLED: { label: "Cancelled", short: "Cancelled", desc: "This order was cancelled", emoji: "✖️" },
};

type Rule = { to: OrderStatus; roles: Role[] };

export const TRANSITIONS: Record<OrderStatus, Rule[]> = {
  PLACED: [
    { to: "RECEIVED", roles: ["OWNER", "ADMIN"] },
    { to: "CANCELLED", roles: ["CUSTOMER", "OWNER", "ADMIN"] },
  ],
  RECEIVED: [
    { to: "PREPARING", roles: ["OWNER", "ADMIN"] },
    { to: "CANCELLED", roles: ["OWNER", "ADMIN"] },
  ],
  PREPARING: [
    { to: "READY", roles: ["OWNER", "ADMIN"] },
    { to: "CANCELLED", roles: ["OWNER", "ADMIN"] },
  ],
  READY: [
    { to: "DISPATCHED", roles: ["RIDER", "ADMIN"] },
    { to: "CANCELLED", roles: ["ADMIN"] },
  ],
  DISPATCHED: [{ to: "DELIVERED", roles: ["RIDER", "ADMIN"] }],
  DELIVERED: [],
  CANCELLED: [],
};

export function nextStatuses(from: OrderStatus, role: Role): OrderStatus[] {
  const eff: Role = role === "SUPER_ADMIN" ? "ADMIN" : role;
  return TRANSITIONS[from].filter((r) => r.roles.includes(eff)).map((r) => r.to);
}

export const ACTIVE_STATUSES: OrderStatus[] = ["PLACED", "RECEIVED", "PREPARING", "READY", "DISPATCHED"];

/** coarse ETA (minutes) stored on the order for each stage */
export const ETA_BY_STATUS: Record<OrderStatus, number> = {
  PLACED: 40,
  RECEIVED: 35,
  PREPARING: 28,
  READY: 18,
  DISPATCHED: 12,
  DELIVERED: 0,
  CANCELLED: 0,
};
