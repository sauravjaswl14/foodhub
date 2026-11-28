import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { handler, ok, parseBody, ApiError, type Ctx } from "@/lib/api";
import { prisma } from "@/lib/db";
import { requireActor, revokeAllForUser } from "@/lib/auth/session";
import { userUpdateSchema } from "@/lib/validators";

export const PATCH = handler(async (req: NextRequest, { params }: Ctx<{ id: string }>) => {
  const actor = await requireActor(["ADMIN"]);
  const { id } = await params;
  const body = await parseBody(req, userUpdateSchema);
  const target = await prisma.user.findFirst({ where: { id, tenantId: actor.tenantId }, select: { id: true } });
  if (!target) throw new ApiError(404, "User not found");
  if (id === actor.id && (body.active === false || (body.role && body.role !== "ADMIN"))) {
    throw new ApiError(400, "You cannot deactivate or demote yourself");
  }

  const { password, ...rest } = body;
  const item = await prisma.user.update({
    where: { id },
    data: { ...rest, ...(password ? { passwordHash: await bcrypt.hash(password, 10) } : {}) },
    select: { id: true, name: true, email: true, phone: true, role: true, active: true, createdAt: true },
  });
  // deactivation / role change / password reset all end existing logins
  if (body.active === false || body.role || password) await revokeAllForUser(id);
  return ok({ item });
});
