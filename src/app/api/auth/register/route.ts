import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { handler, ok, parseBody, rateLimit, clientIp, ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { registerSchema } from "@/lib/validators";
import { applyAuthCookies, issueSession, homeFor } from "@/lib/auth/session";
import type { Role } from "@/lib/enums";

export const POST = handler(async (req: NextRequest) => {
  rateLimit(`register:${clientIp(req)}`, 10, 60 * 60 * 1000);
  const tenant = await requireTenant();
  const body = await parseBody(req, registerSchema);

  const exists = await prisma.user.findFirst({ where: { tenantId: tenant.id, email: body.email }, select: { id: true } });
  if (exists) throw new ApiError(409, "An account with this email already exists", "EMAIL_TAKEN");

  const user = await prisma.user.create({
    data: {
      tenantId: tenant.id,
      email: body.email,
      name: body.name,
      phone: body.phone ?? null,
      passwordHash: await bcrypt.hash(body.password, 10),
      role: "CUSTOMER", // public sign-up can only ever create customers
    },
    select: { id: true, tenantId: true, role: true, name: true, email: true },
  });

  const tokens = await issueSession({ id: user.id, tenantId: user.tenantId, role: user.role as Role }, req);
  const res = ok({ user: { id: user.id, name: user.name, email: user.email, role: user.role }, next: homeFor(user.role as Role) }, { status: 201 });
  return applyAuthCookies(res, tokens);
});
