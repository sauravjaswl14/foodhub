import { NextRequest } from "next/server";
import { handler, ok, parseBody, rateLimit } from "@/lib/api";
import { prisma } from "@/lib/db";
import { requireActor } from "@/lib/auth/session";
import { locationSchema } from "@/lib/validators";

/** The rider console pushes its GPS (or simulated) position here every couple of seconds. */
export const POST = handler(async (req: NextRequest) => {
  const actor = await requireActor(["RIDER"]);
  rateLimit(`loc:${actor.id}`, 120, 60 * 1000);
  const b = await parseBody(req, locationSchema);
  await prisma.riderLocation.upsert({
    where: { riderId: actor.id },
    create: { riderId: actor.id, lat: b.lat, lng: b.lng, heading: b.heading ?? 0, speedKmh: b.speedKmh ?? null },
    update: { lat: b.lat, lng: b.lng, heading: b.heading ?? 0, speedKmh: b.speedKmh ?? null },
  });
  return ok({ ok: true });
});
