import { NextRequest } from "next/server";
import { handler, ok, parseBody, ApiError, type Ctx } from "@/lib/api";
import { prisma } from "@/lib/db";
import { requireActor } from "@/lib/auth/session";
import { restaurantSchema } from "@/lib/validators";
import { assertRestaurantAccess, uniqueSlug } from "@/lib/scope";

export const PATCH = handler(async (req: NextRequest, { params }: Ctx<{ id: string }>) => {
  const actor = await requireActor(["ADMIN", "OWNER"]);
  const { id } = await params;
  await assertRestaurantAccess(actor, id);
  const { ownerId, ...body } = await parseBody(req, restaurantSchema.partial());

  const data: Record<string, unknown> = { ...body };
  if (body.name) data.slug = await uniqueSlug("restaurant", actor.tenantId, body.name, id);
  if (ownerId !== undefined && actor.role === "ADMIN") {
    if (ownerId) {
      const o = await prisma.user.findFirst({ where: { id: ownerId, tenantId: actor.tenantId, role: "OWNER" }, select: { id: true } });
      if (!o) throw new ApiError(400, "Owner must be a restaurant-owner user of this tenant");
    }
    data.ownerId = ownerId;
  }
  const item = await prisma.restaurant.update({ where: { id }, data });
  return ok({ item });
});

export const DELETE = handler(async (_req: NextRequest, { params }: Ctx<{ id: string }>) => {
  const actor = await requireActor(["ADMIN", "OWNER"]);
  const { id } = await params;
  await assertRestaurantAccess(actor, id);
  const orders = await prisma.order.count({ where: { restaurantId: id } });
  if (orders > 0) {
    // keep history intact: hide instead of delete
    await prisma.restaurant.update({ where: { id }, data: { active: false, isOpen: false } });
    return ok({ ok: true, archived: true });
  }
  await prisma.restaurant.delete({ where: { id } });
  return ok({ ok: true });
});
