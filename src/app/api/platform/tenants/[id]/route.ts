import { NextRequest } from "next/server";
import { handler, ok, parseBody, type Ctx } from "@/lib/api";
import { prisma } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/auth/session";
import { tenantUpdateSchema } from "@/lib/validators";

export const PATCH = handler(async (req: NextRequest, { params }: Ctx<{ id: string }>) => {
  await requireSuperAdmin();
  const { id } = await params;
  const b = await parseBody(req, tenantUpdateSchema);
  await prisma.tenant.update({ where: { id }, data: b });
  return ok({ ok: true });
});
