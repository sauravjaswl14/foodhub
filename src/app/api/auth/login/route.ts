import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { handler, ok, parseBody, rateLimit, clientIp, ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { loginSchema } from "@/lib/validators";
import { applyAuthCookies, issueSession, homeFor } from "@/lib/auth/session";
import type { Role } from "@/lib/enums";

// compared against when the email is unknown so response time doesn't reveal which emails exist
const DUMMY_HASH = "$2a$10$CwTycUXWue0Thq9StjUM0uJ8.Qw3vJ3v3o1w1h8cXQw0wZ2P0yN4e";

export const POST = handler(async (req: NextRequest) => {
  const tenant = await requireTenant();
  const body = await parseBody(req, loginSchema);
  rateLimit(`login:${clientIp(req)}:${body.email}`, 8, 10 * 60 * 1000);

  // tenant users, or platform super admins (tenantId = null) who may sign in on any tenant
  const user = await prisma.user.findFirst({
    where: { email: body.email, OR: [{ tenantId: tenant.id }, { tenantId: null, role: "SUPER_ADMIN" }] },
  });

  const valid = await bcrypt.compare(body.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid || !user.active) throw new ApiError(401, "Incorrect email or password", "BAD_CREDENTIALS");

  const tokens = await issueSession({ id: user.id, tenantId: user.tenantId, role: user.role as Role }, req);
  const res = ok({
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    next: homeFor(user.role as Role),
  });
  return applyAuthCookies(res, tokens);
});
