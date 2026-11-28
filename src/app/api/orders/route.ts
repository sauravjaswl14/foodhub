import { NextRequest } from "next/server";
import { handler, ok, parseBody, ApiError, rateLimit } from "@/lib/api";
import { prisma } from "@/lib/db";
import { requireActor } from "@/lib/auth/session";
import { requireTenant } from "@/lib/tenant";
import { orderCreateSchema } from "@/lib/validators";
import { orderInclude, orderNumber, serializeOrder } from "@/lib/orders";
import { ETA_BY_STATUS } from "@/lib/orderFlow";

/** The signed-in customer's own orders, newest first. */
export const GET = handler(async () => {
  const actor = await requireActor(["CUSTOMER", "ADMIN", "OWNER", "RIDER"]);
  const rows = await prisma.order.findMany({
    where: { tenantId: actor.tenantId, customerId: actor.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: orderInclude,
  });
  return ok({ items: rows.map(serializeOrder) });
});

/**
 * Place an order. Prices, availability and totals are always recomputed from the database –
 * the client only supplies food ids and quantities.
 */
export const POST = handler(async (req: NextRequest) => {
  const actor = await requireActor(); // any signed-in user can order; guests cannot
  rateLimit(`order:${actor.id}`, 15, 10 * 60 * 1000);
  const tenant = await requireTenant();
  const body = await parseBody(req, orderCreateSchema);

  // merge duplicate lines
  const qty = new Map<string, number>();
  for (const i of body.items) qty.set(i.foodId, Math.min(20, (qty.get(i.foodId) ?? 0) + i.quantity));

  const foods = await prisma.foodItem.findMany({
    where: { id: { in: [...qty.keys()] }, tenantId: tenant.id },
    include: { restaurant: { select: { id: true, name: true, isOpen: true, active: true, prepTimeMin: true } } },
  });
  if (foods.length !== qty.size) throw new ApiError(400, "Some items are no longer on the menu", "ITEM_GONE");

  const restaurantIds = new Set(foods.map((f) => f.restaurantId));
  if (restaurantIds.size !== 1) throw new ApiError(400, "An order can only contain items from one restaurant", "MULTI_RESTAURANT");
  const unavailable = foods.find((f) => !f.available);
  if (unavailable) throw new ApiError(409, `${unavailable.name} is currently unavailable`, "UNAVAILABLE");
  const restaurant = foods[0].restaurant;
  if (!restaurant.active || !restaurant.isOpen) throw new ApiError(409, `${restaurant.name} is closed right now`, "CLOSED");

  const subtotal = foods.reduce((s, f) => s + f.priceCents * (qty.get(f.id) ?? 0), 0);
  const deliveryFee = tenant.deliveryFeeCents;
  const tax = Math.round((subtotal * tenant.taxRateBp) / 10000);
  const total = subtotal + deliveryFee + tax;
  const prep = Math.max(...foods.map((f) => f.prepTimeMin), restaurant.prepTimeMin);

  // CARD is simulated here – plug a payment provider in before flipping to PAID for real.
  const card = body.paymentMethod === "CARD";

  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const order = await prisma.order.create({
        data: {
          tenantId: tenant.id,
          number: orderNumber(tenant.slug),
          customerId: actor.id,
          restaurantId: restaurant.id,
          status: "PLACED",
          paymentMethod: body.paymentMethod,
          paymentStatus: card ? "PAID" : "PENDING",
          subtotalCents: subtotal,
          deliveryFeeCents: deliveryFee,
          taxCents: tax,
          totalCents: total,
          address: body.address,
          lat: body.lat,
          lng: body.lng,
          phone: body.phone ?? null,
          notes: body.notes ?? null,
          etaMinutes: ETA_BY_STATUS.PLACED + Math.max(0, prep - 15),
          items: {
            create: foods.map((f) => ({
              foodId: f.id,
              name: f.name,
              emoji: f.emoji,
              unitPriceCents: f.priceCents,
              quantity: qty.get(f.id) ?? 1,
            })),
          },
          events: { create: { status: "PLACED", actorId: actor.id, note: "Order placed" } },
        },
        include: orderInclude,
      });
      return ok({ order: serializeOrder(order) }, { status: 201 });
    } catch (e: unknown) {
      if ((e as { code?: string }).code === "P2002") continue; // order-number collision, retry
      throw e;
    }
  }
  throw new ApiError(500, "Could not create the order, please retry");
});
