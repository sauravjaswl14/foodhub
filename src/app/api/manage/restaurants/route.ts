import { NextRequest } from "next/server";
import { handler, ok, parseBody, ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { requireActor } from "@/lib/auth/session";
import { restaurantSchema } from "@/lib/validators";
import { uniqueSlug } from "@/lib/scope";

export const GET = handler(async () => {
  const actor = await requireActor(["ADMIN", "OWNER"]);
  const rows = await prisma.restaurant.findMany({
    where: { tenantId: actor.tenantId, ...(actor.role === "OWNER" ? { ownerId: actor.id } : {}) },
    orderBy: { name: "asc" },
    include: { owner: { select: { name: true } }, _count: { select: { foods: true } } },
  });
  return ok({
    items: rows.map((r) => ({
      ...r,
      createdAt: undefined,
      updatedAt: undefined,
      ownerName: r.owner?.name ?? null,
      owner: undefined,
      foodCount: r._count.foods,
      _count: undefined,
    })),
  });
});

export const POST = handler(async (req: NextRequest) => {
  const actor = await requireActor(["ADMIN", "OWNER"]);
  const body = await parseBody(req, restaurantSchema);

  let ownerId: string | null = actor.role === "OWNER" ? actor.id : (body.ownerId ?? null);
  if (ownerId && actor.role === "ADMIN") {
    const o = await prisma.user.findFirst({ where: { id: ownerId, tenantId: actor.tenantId, role: "OWNER" }, select: { id: true } });
    if (!o) throw new ApiError(400, "Owner must be a restaurant-owner user of this tenant");
    ownerId = o.id;
  }

  const item = await prisma.restaurant.create({
    data: {
      ...body,
      image: body.image ?? null,
      description: body.description ?? null,
      ownerId,
      tenantId: actor.tenantId,
      slug: await uniqueSlug("restaurant", actor.tenantId, body.name),
    },
  });
  return ok({ item }, { status: 201 });
});
