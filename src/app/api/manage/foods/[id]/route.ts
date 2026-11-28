import { NextRequest } from "next/server";
import { handler, ok, parseBody, ApiError, type Ctx } from "@/lib/api";
import { prisma } from "@/lib/db";
import { requireActor } from "@/lib/auth/session";
import { foodSchema } from "@/lib/validators";
import { assertRestaurantAccess } from "@/lib/scope";

async function loadOwned(actorTenant: string, id: string) {
  const f = await prisma.foodItem.findFirst({ where: { id, tenantId: actorTenant }, select: { id: true, restaurantId: true } });
  if (!f) throw new ApiError(404, "Food item not found");
  return f;
}

export const PATCH = handler(async (req: NextRequest, { params }: Ctx<{ id: string }>) => {
  const actor = await requireActor(["ADMIN", "OWNER"]);
  const { id } = await params;
  const current = await loadOwned(actor.tenantId, id);
  await assertRestaurantAccess(actor, current.restaurantId);
  const { price, ...body } = await parseBody(req, foodSchema.partial());

  if (body.restaurantId && body.restaurantId !== current.restaurantId) await assertRestaurantAccess(actor, body.restaurantId);
  if (body.categoryId) {
    const cat = await prisma.category.findFirst({ where: { id: body.categoryId, tenantId: actor.tenantId }, select: { id: true } });
    if (!cat) throw new ApiError(400, "Unknown category");
  }
  const item = await prisma.foodItem.update({
    where: { id },
    data: { ...body, ...(price !== undefined ? { priceCents: Math.round(price * 100) } : {}) },
  });
  return ok({ item });
});

export const DELETE = handler(async (_req: NextRequest, { params }: Ctx<{ id: string }>) => {
  const actor = await requireActor(["ADMIN", "OWNER"]);
  const { id } = await params;
  const current = await loadOwned(actor.tenantId, id);
  await assertRestaurantAccess(actor, current.restaurantId);
  await prisma.foodItem.delete({ where: { id } }); // order items keep a name/price snapshot (foodId -> null)
  return ok({ ok: true });
});
