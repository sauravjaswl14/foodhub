import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { handler, ok, parseBody, ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { requireActor } from "@/lib/auth/session";
import { userCreateSchema } from "@/lib/validators";

export const GET = handler(async (req: NextRequest) => {
  // owners need the rider list for nothing; admins manage everyone
  const actor = await requireActor(["ADMIN"]);
  const role = req.nextUrl.searchParams.get("role");
  const rows = await prisma.user.findMany({
    where: { tenantId: actor.tenantId, ...(role ? { role: role as never } : {}) },
    orderBy: [{ role: "asc" }, { createdAt: "desc" }],
    select: { id: true, name: true, email: true, phone: true, role: true, active: true, createdAt: true },
    take: 500,
  });
  return ok({ items: rows });
});

export const POST = handler(async (req: NextRequest) => {
  const actor = await requireActor(["ADMIN"]);
  const body = await parseBody(req, userCreateSchema);
  const exists = await prisma.user.findFirst({ where: { tenantId: actor.tenantId, email: body.email }, select: { id: true } });
  if (exists) throw new ApiError(409, "A user with this email already exists", "EMAIL_TAKEN");
  const item = await prisma.user.create({
    data: {
      tenantId: actor.tenantId,
      name: body.name,
      email: body.email,
      phone: body.phone ?? null,
      role: body.role,
      passwordHash: await bcrypt.hash(body.password, 10),
    },
    select: { id: true, name: true, email: true, phone: true, role: true, active: true, createdAt: true },
  });
  return ok({ item }, { status: 201 });
});
