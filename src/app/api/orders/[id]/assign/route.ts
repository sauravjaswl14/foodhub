import { NextRequest } from "next/server";
import { z } from "zod";
import { handler, ok, parseBody, ApiError, type Ctx } from "@/lib/api";
import { prisma } from "@/lib/db";
import { requireActor } from "@/lib/auth/session";
import { loadOrderForActor } from "@/lib/orders";

export const POST = handler(async (req: NextRequest, { params }: Ctx<{ id: string }>) => {
  const actor = await requireActor(["ADMIN", "OWNER"]);
  const { id } = await params;
  const { riderId } = await parseBody(req, z.object({ riderId: z.string().nullable() }));
  const order = await loadOrderForActor(actor, id);
  if (!["PLACED", "RECEIVED", "PREPARING", "READY"].includes(order.status)) {
    throw new ApiError(409, "A rider can only be (re)assigned before the order is dispatched");
  }
  if (riderId) {
    const r = await prisma.user.findFirst({ where: { id: riderId, tenantId: actor.tenantId, role: "RIDER", active: true }, select: { id: true } });
    if (!r) throw new ApiError(400, "Unknown rider");
  }
  await prisma.order.update({ where: { id }, data: { riderId } });
  return ok({ ok: true });
});
