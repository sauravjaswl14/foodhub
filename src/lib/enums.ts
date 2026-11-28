// Plain mirrors of the Prisma enums so client components never import @prisma/client.

export const ROLES = ["SUPER_ADMIN", "ADMIN", "OWNER", "RIDER", "CUSTOMER"] as const;
export type Role = (typeof ROLES)[number];

export const ORDER_STATUSES = [
  "PLACED",
  "RECEIVED",
  "PREPARING",
  "READY",
  "DISPATCHED",
  "DELIVERED",
  "CANCELLED",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_METHODS = ["COD", "CARD"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const ROLE_LABEL: Record<Role, string> = {
  SUPER_ADMIN: "Platform admin",
  ADMIN: "Admin",
  OWNER: "Restaurant owner",
  RIDER: "Rider",
  CUSTOMER: "Customer",
};
