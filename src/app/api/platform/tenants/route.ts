import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { handler, ok, parseBody, ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/auth/session";
import { tenantCreateSchema } from "@/lib/validators";

const RESERVED = new Set(["www", "api", "admin", "app", "static", "assets", "platform"]);

export const GET = handler(async () => {
  await requireSuperAdmin();
  const rows = await prisma.tenant.findMany({
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { restaurants: true, orders: true, users: true, foods: true } } },
  });
  return ok({
    items: rows.map((t) => ({
      id: t.id,
      slug: t.slug,
      name: t.name,
      tagline: t.tagline,
      brandColor: t.brandColor,
      domain: t.domain,
      active: t.active,
      restaurants: t._count.restaurants,
      orders: t._count.orders,
      users: t._count.users,
      foods: t._count.foods,
      createdAt: t.createdAt.toISOString(),
    })),
  });
});

/** Onboard a new tenant together with its first admin account. */
export const POST = handler(async (req: NextRequest) => {
  await requireSuperAdmin();
  const b = await parseBody(req, tenantCreateSchema);
  if (RESERVED.has(b.slug)) throw new ApiError(400, "That sub-domain is reserved");

  const taken = await prisma.tenant.findUnique({ where: { slug: b.slug }, select: { id: true } });
  if (taken) throw new ApiError(409, "That sub-domain is already taken", "SLUG_TAKEN");

  const tenant = await prisma.tenant.create({
    data: {
      slug: b.slug,
      name: b.name,
      tagline: b.tagline ?? null,
      brandColor: b.brandColor,
      currencySymbol: b.currencySymbol,
      centerLat: b.centerLat,
      centerLng: b.centerLng,
      users: {
        create: {
          name: b.adminName,
          email: b.adminEmail,
          role: "ADMIN",
          passwordHash: await bcrypt.hash(b.adminPassword, 10),
        },
      },
    },
  });
  return ok({ item: { id: tenant.id, slug: tenant.slug } }, { status: 201 });
});
