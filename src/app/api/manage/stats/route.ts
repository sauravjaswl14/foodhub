import { handler, ok } from "@/lib/api";
import { prisma } from "@/lib/db";
import { requireActor } from "@/lib/auth/session";
import { ownedRestaurantIds } from "@/lib/scope";
import { ACTIVE_STATUSES } from "@/lib/orderFlow";

export const GET = handler(async () => {
  const actor = await requireActor(["ADMIN", "OWNER"]);
  const ids = await ownedRestaurantIds(actor);
  const scope = { tenantId: actor.tenantId, ...(ids ? { restaurantId: { in: ids } } : {}) };

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const weekAgo = new Date(Date.now() - 7 * 86400_000);

  const [activeCount, todayOrders, todayRevenue, weekRevenue, byStatus, topItems, foodCount, restaurantCount, riderCount] =
    await Promise.all([
      prisma.order.count({ where: { ...scope, status: { in: ACTIVE_STATUSES } } }),
      prisma.order.count({ where: { ...scope, createdAt: { gte: startOfDay } } }),
      prisma.order.aggregate({ where: { ...scope, createdAt: { gte: startOfDay }, status: { not: "CANCELLED" } }, _sum: { totalCents: true } }),
      prisma.order.aggregate({ where: { ...scope, createdAt: { gte: weekAgo }, status: { not: "CANCELLED" } }, _sum: { totalCents: true } }),
      prisma.order.groupBy({ by: ["status"], where: scope, _count: { _all: true } }),
      prisma.orderItem.groupBy({
        by: ["name", "emoji"],
        where: { order: { ...scope, status: { not: "CANCELLED" } } },
        _sum: { quantity: true },
        orderBy: { _sum: { quantity: "desc" } },
        take: 5,
      }),
      prisma.foodItem.count({ where: { tenantId: actor.tenantId, ...(ids ? { restaurantId: { in: ids } } : {}) } }),
      prisma.restaurant.count({ where: { tenantId: actor.tenantId, ...(ids ? { id: { in: ids } } : {}) } }),
      actor.role === "ADMIN" ? prisma.user.count({ where: { tenantId: actor.tenantId, role: "RIDER", active: true } }) : Promise.resolve(0),
    ]);

  return ok({
    activeOrders: activeCount,
    todayOrders,
    todayRevenueCents: todayRevenue._sum.totalCents ?? 0,
    weekRevenueCents: weekRevenue._sum.totalCents ?? 0,
    byStatus: Object.fromEntries(byStatus.map((s) => [s.status, s._count._all])),
    topItems: topItems.map((t) => ({ name: t.name, emoji: t.emoji, sold: t._sum.quantity ?? 0 })),
    foodCount,
    restaurantCount,
    riderCount,
  });
});
