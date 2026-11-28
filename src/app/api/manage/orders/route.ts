import { NextRequest } from "next/server";
import { handler, ok } from "@/lib/api";
import { prisma } from "@/lib/db";
import { requireActor } from "@/lib/auth/session";
import { orderInclude, serializeOrder } from "@/lib/orders";
import { ownedRestaurantIds } from "@/lib/scope";
import { ACTIVE_STATUSES } from "@/lib/orderFlow";

export const GET = handler(async (req: NextRequest) => {
  const actor = await requireActor(["ADMIN", "OWNER"]);
  const scope = req.nextUrl.searchParams.get("scope") === "all" ? "all" : "active";
  const ids = await ownedRestaurantIds(actor);

  const rows = await prisma.order.findMany({
    where: {
      tenantId: actor.tenantId,
      ...(ids ? { restaurantId: { in: ids } } : {}),
      ...(scope === "active" ? { status: { in: ACTIVE_STATUSES } } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: orderInclude,
  });

  const riders =
    actor.role === "ADMIN" || actor.role === "OWNER"
      ? await prisma.user.findMany({
          where: { tenantId: actor.tenantId, role: "RIDER", active: true },
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        })
      : [];

  return ok({ items: rows.map(serializeOrder), riders }, { headers: { "Cache-Control": "no-store" } });
});
