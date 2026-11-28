import { NextRequest } from "next/server";
import { handler, ok, parseBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import { requireActor } from "@/lib/auth/session";
import { settingsSchema } from "@/lib/validators";

export const GET = handler(async () => {
  const actor = await requireActor(["ADMIN"]);
  const t = await prisma.tenant.findUniqueOrThrow({ where: { id: actor.tenantId } });
  return ok({
    item: {
      name: t.name,
      tagline: t.tagline ?? "",
      brandColor: t.brandColor,
      currencySymbol: t.currencySymbol,
      deliveryFee: t.deliveryFeeCents / 100,
      taxRatePercent: t.taxRateBp / 100,
      centerLat: t.centerLat,
      centerLng: t.centerLng,
    },
  });
});

export const PATCH = handler(async (req: NextRequest) => {
  const actor = await requireActor(["ADMIN"]);
  const b = await parseBody(req, settingsSchema);
  await prisma.tenant.update({
    where: { id: actor.tenantId },
    data: {
      name: b.name,
      tagline: b.tagline ?? null,
      brandColor: b.brandColor,
      currencySymbol: b.currencySymbol,
      deliveryFeeCents: Math.round(b.deliveryFee * 100),
      taxRateBp: Math.round(b.taxRatePercent * 100),
      centerLat: b.centerLat,
      centerLng: b.centerLng,
    },
  });
  return ok({ ok: true });
});
