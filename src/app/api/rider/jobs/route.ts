import { handler, ok } from "@/lib/api";
import { prisma } from "@/lib/db";
import { requireActor } from "@/lib/auth/session";
import { orderInclude, serializeOrder } from "@/lib/orders";

export const GET = handler(async () => {
  const actor = await requireActor(["RIDER"]);
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [available, mine, deliveredToday, loc] = await Promise.all([
    prisma.order.findMany({
      where: { tenantId: actor.tenantId, status: "READY", riderId: null },
      orderBy: { createdAt: "asc" },
      take: 20,
      include: orderInclude,
    }),
    prisma.order.findMany({
      where: { tenantId: actor.tenantId, riderId: actor.id, status: { in: ["READY", "DISPATCHED"] } },
      orderBy: { createdAt: "asc" },
      include: orderInclude,
    }),
    prisma.order.count({ where: { tenantId: actor.tenantId, riderId: actor.id, status: "DELIVERED", deliveredAt: { gte: startOfDay } } }),
    prisma.riderLocation.findUnique({ where: { riderId: actor.id } }),
  ]);

  return ok(
    {
      available: available.map(serializeOrder),
      mine: mine.map(serializeOrder),
      deliveredToday,
      location: loc ? { lat: loc.lat, lng: loc.lng } : null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});
