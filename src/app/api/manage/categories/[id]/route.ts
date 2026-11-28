import { NextRequest } from "next/server";
import { handler, ok, parseBody, ApiError, type Ctx } from "@/lib/api";
import { prisma } from "@/lib/db";
import { requireActor, type Actor } from "@/lib/auth/session";
import { categorySchema } from "@/lib/validators";
import { uniqueSlug } from "@/lib/scope";

async function load(actor: Actor, id: string) {
  const c = await prisma.category.findFirst({ where: { id, tenantId: actor.tenantId } });
  if (!c) throw new ApiError(404, "Category not found");
  if (actor.role !== "ADMIN" && c.ownerId !== actor.id) {
    throw new ApiError(403, "Only the admin can change shared categories", "FORBIDDEN");
  }
  return c;
}

export const PATCH = handler(async (req: NextRequest, { params }: Ctx<{ id: string }>) => {
  const actor = await requireActor(["ADMIN", "OWNER"]);
  const { id } = await params;
  const current = await load(actor, id);
  const body = await parseBody(req, categorySchema.partial());
  const item = await prisma.category.update({
    where: { id },
    data: {
      ...body,
      slug: body.name && body.name !== current.name ? await uniqueSlug("category", actor.tenantId, body.name, id) : undefined,
    },
  });
  return ok({ item });
});

export const DELETE = handler(async (_req: NextRequest, { params }: Ctx<{ id: string }>) => {
  const actor = await requireActor(["ADMIN", "OWNER"]);
  const { id } = await params;
  await load(actor, id);
  const used = await prisma.foodItem.count({ where: { categoryId: id } });
  if (used > 0) throw new ApiError(409, `Move or delete its ${used} food item(s) first`, "IN_USE");
  await prisma.category.delete({ where: { id } });
  return ok({ ok: true });
});
