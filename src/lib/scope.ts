import "server-only";
import { prisma } from "./db";
import { ApiError } from "./api";
import type { Actor } from "./auth/session";
import { slugify } from "./validators";

type SlugModel = "category" | "restaurant";

/** slug unique within a tenant: pizza, pizza-2, pizza-3 … */
export async function uniqueSlug(model: SlugModel, tenantId: string, name: string, ignoreId?: string) {
  const base = slugify(name);
  for (let i = 1; i < 50; i++) {
    const slug = i === 1 ? base : `${base}-${i}`;
    const where = { tenantId, slug, ...(ignoreId ? { NOT: { id: ignoreId } } : {}) };
    const hit =
      model === "category"
        ? await prisma.category.findFirst({ where, select: { id: true } })
        : await prisma.restaurant.findFirst({ where, select: { id: true } });
    if (!hit) return slug;
  }
  return `${base}-${Date.now().toString(36)}`;
}

/** restaurant ids an owner may manage (admins: undefined = all). */
export async function ownedRestaurantIds(actor: Actor): Promise<string[] | undefined> {
  if (actor.role === "ADMIN") return undefined;
  const rows = await prisma.restaurant.findMany({
    where: { tenantId: actor.tenantId, ownerId: actor.id },
    select: { id: true },
  });
  return rows.map((r) => r.id);
}

export async function assertRestaurantAccess(actor: Actor, restaurantId: string) {
  const r = await prisma.restaurant.findFirst({
    where: { id: restaurantId, tenantId: actor.tenantId },
    select: { id: true, ownerId: true },
  });
  if (!r) throw new ApiError(404, "Restaurant not found");
  if (actor.role !== "ADMIN" && r.ownerId !== actor.id) throw new ApiError(403, "That is not your restaurant", "FORBIDDEN");
  return r;
}
