import { NextRequest } from "next/server";
import { handler, ok, parseBody, ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { requireActor } from "@/lib/auth/session";
import { foodSchema } from "@/lib/validators";
import { assertRestaurantAccess, ownedRestaurantIds } from "@/lib/scope";

export const GET = handler(async () => {
  const actor = await requireActor(["ADMIN", "OWNER"]);
  const ids = await ownedRestaurantIds(actor);
  const rows = await prisma.foodItem.findMany({
    where: { tenantId: actor.tenantId, ...(ids ? { restaurantId: { in: ids } } : {}) },
    orderBy: [{ restaurantId: "asc" }, { name: "asc" }],
    include: { restaurant: { select: { name: true } }, category: { select: { name: true, emoji: true } } },
  });
  return ok({
    items: rows.map((f) => ({
      ...f,
      createdAt: undefined,
      updatedAt: undefined,
      price: f.priceCents / 100,
      restaurantName: f.restaurant.name,
      categoryName: `${f.category.emoji} ${f.category.name}`,
      restaurant: undefined,
      category: undefined,
    })),
  });
});

export const POST = handler(async (req: NextRequest) => {
  const actor = await requireActor(["ADMIN", "OWNER"]);
  const { price, ...body } = await parseBody(req, foodSchema);
  await assertRestaurantAccess(actor, body.restaurantId);
  const cat = await prisma.category.findFirst({ where: { id: body.categoryId, tenantId: actor.tenantId }, select: { id: true } });
  if (!cat) throw new ApiError(400, "Unknown category");

  const item = await prisma.foodItem.create({
    data: { ...body, image: body.image ?? null, calories: body.calories ?? null, priceCents: Math.round(price * 100), tenantId: actor.tenantId },
  });
  return ok({ item }, { status: 201 });
});
