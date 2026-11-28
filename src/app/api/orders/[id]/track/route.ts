import { handler, ok, type Ctx } from "@/lib/api";
import { prisma } from "@/lib/db";
import { requireActor } from "@/lib/auth/session";
import { loadOrderForActor, serializeOrder } from "@/lib/orders";

/** Polled every few seconds by the tracking page: status, timeline and (while out for delivery) the rider's position. */
export const GET = handler(async (_req, { params }: Ctx<{ id: string }>) => {
  const actor = await requireActor();
  const { id } = await params;
  const order = await loadOrderForActor(actor, id);

  // the rider's position is only shared with the customer while the order is actually on the road
  const live = order.status === "DISPATCHED" && order.riderId;
  const loc = live
    ? await prisma.riderLocation.findUnique({ where: { riderId: order.riderId! } })
    : null;

  return ok(
    {
      order: serializeOrder(order),
      rider: loc
        ? { lat: loc.lat, lng: loc.lng, heading: loc.heading, speedKmh: loc.speedKmh, updatedAt: loc.updatedAt.toISOString() }
        : null,
      serverTime: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});
