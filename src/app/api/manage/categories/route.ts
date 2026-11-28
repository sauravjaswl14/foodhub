import { NextRequest } from "next/server";
import { handler, ok, parseBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import { requireActor } from "@/lib/auth/session";
import { categorySchema } from "@/lib/validators";
import { uniqueSlug } from "@/lib/scope";

export const GET = handler(async () => {
  const actor = await requireActor(["ADMIN", "OWNER"]);
  const rows = await prisma.category.findMany({
    where: { tenantId: actor.tenantId },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { foods: true } } },
  });
  return ok({
    items: rows.map((c) => ({
      ...c,
      createdAt: undefined,
      updatedAt: undefined,
      foodCount: c._count.foods,
      _count: undefined,
      editable: actor.role === "ADMIN" || c.ownerId === actor.id,
    })),
  });
});

export const POST = handler(async (req: NextRequest) => {
  const actor = await requireActor(["ADMIN", "OWNER"]);
  const body = await parseBody(req, categorySchema);
  const item = await prisma.category.create({
    data: {
      ...body,
      image: body.image ?? null,
      description: body.description ?? null,
      tenantId: actor.tenantId,
      // admin categories are tenant-wide; owner categories remember their creator
      ownerId: actor.role === "OWNER" ? actor.id : null,
      slug: await uniqueSlug("category", actor.tenantId, body.name),
    },
  });
  return ok({ item }, { status: 201 });
});
