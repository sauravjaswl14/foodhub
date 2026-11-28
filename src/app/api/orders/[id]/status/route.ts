import { NextRequest } from "next/server";
import { handler, ok, parseBody, ApiError, type Ctx } from "@/lib/api";
import { prisma } from "@/lib/db";
import { requireActor } from "@/lib/auth/session";
import { orderStatusSchema } from "@/lib/validators";
import { loadOrderForActor, serializeOrder, orderInclude } from "@/lib/orders";
import { ETA_BY_STATUS, nextStatuses } from "@/lib/orderFlow";

/**
 * Move an order along its lifecycle.
 * Who may do what is defined once in orderFlow.TRANSITIONS; on top of that we check ownership:
 *  customer -> own order (cancel while PLACED) · owner -> own restaurant · rider -> pick up unassigned / deliver own · admin -> any
 */
export const POST = handler(async (req: NextRequest, { params }: Ctx<{ id: string }>) => {
  const actor = await requireActor();
  const { id } = await params;
  const { status: to, note } = await parseBody(req, orderStatusSchema);
  const order = await loadOrderForActor(actor, id);

  if (!nextStatuses(order.status, actor.role).includes(to)) {
    throw new ApiError(409, `You cannot move an order from ${order.status} to ${to}`, "BAD_TRANSITION");
  }
  if (actor.role === "RIDER") {
    if (to === "DISPATCHED" && order.riderId && order.riderId !== actor.id) throw new ApiError(409, "Another rider already took this order");
    if (to === "DELIVERED" && order.riderId !== actor.id) throw new ApiError(403, "This is not your delivery", "FORBIDDEN");
  }

  const now = new Date();
  const data: Record<string, unknown> = { status: to, etaMinutes: ETA_BY_STATUS[to] };
  if (to === "DISPATCHED" && !order.riderId) data.riderId = actor.id;
  if (to === "DISPATCHED" && actor.role === "ADMIN" && !order.riderId) {
    throw new ApiError(409, "Assign a rider before dispatching", "NO_RIDER");
  }
  if (to === "DELIVERED") {
    data.deliveredAt = now;
    if (order.paymentMethod === "COD") data.paymentStatus = "PAID"; // cash collected on the doorstep
  }
  if (to === "CANCELLED" && order.paymentStatus === "PAID") data.paymentStatus = "REFUNDED";

  // compare-and-swap on the current status so two people clicking at once can't skip a stage
  const swapped = await prisma.order.updateMany({ where: { id, status: order.status }, data });
  if (swapped.count !== 1) throw new ApiError(409, "This order was just updated by someone else – refresh", "STALE");

  await prisma.orderEvent.create({
    data: {
      orderId: id,
      status: to,
      actorId: actor.id,
      note: note ?? (to === "CANCELLED" ? "Order cancelled" : null),
    },
  });

  const fresh = await prisma.order.findUniqueOrThrow({ where: { id }, include: orderInclude });
  return ok({ order: serializeOrder(fresh) });
});
