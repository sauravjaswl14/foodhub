import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import type { Tenant } from "@prisma/client";
import { prisma } from "./db";
import { env } from "./env";
import { ApiError } from "./api";

/** Resolve the tenant for the current request from the headers set by middleware. */
export const resolveTenant = cache(async (): Promise<Tenant | null> => {
  const h = await headers();
  const slug = h.get("x-tenant-slug");
  const host = h.get("x-tenant-host");
  const source = h.get("x-tenant-source");

  let tenant: Tenant | null = null;
  if (slug) tenant = await prisma.tenant.findUnique({ where: { slug } });
  if (!tenant && host) tenant = await prisma.tenant.findUnique({ where: { domain: host } });
  // an unknown *sub-domain* is a 404; stale overrides / bare hosts fall back to the default tenant
  if (!tenant && source !== "subdomain") {
    tenant = await prisma.tenant.findUnique({ where: { slug: env.defaultTenant } });
  }
  return tenant && tenant.active ? tenant : null;
});

/** For pages / layouts. */
export async function getTenant(): Promise<Tenant> {
  const t = await resolveTenant();
  if (!t) notFound();
  return t;
}

/** For route handlers. */
export async function requireTenant(): Promise<Tenant> {
  const t = await resolveTenant();
  if (!t) throw new ApiError(404, "Unknown tenant", "TENANT_NOT_FOUND");
  return t;
}

/** Safe-to-expose subset (passed to client components). */
export type PublicTenant = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  brandColor: string;
  currencySymbol: string;
  deliveryFeeCents: number;
  taxRateBp: number;
  centerLat: number;
  centerLng: number;
};

export function toPublicTenant(t: Tenant): PublicTenant {
  return {
    id: t.id,
    slug: t.slug,
    name: t.name,
    tagline: t.tagline,
    brandColor: t.brandColor,
    currencySymbol: t.currencySymbol,
    deliveryFeeCents: t.deliveryFeeCents,
    taxRateBp: t.taxRateBp,
    centerLat: t.centerLat,
    centerLng: t.centerLng,
  };
}

/** Ink or white text, whichever reads better on the tenant's brand colour. Returns an "r g b" triplet. */
export function onBrandTriplet(hex: string): string {
  const [r, g, b] = hexToRgbTriplet(hex).split(" ").map(Number);
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  // contrast vs ink (#10281C, L≈0.018) compared with contrast vs white
  const vsInk = (L + 0.05) / (0.018 + 0.05);
  const vsWhite = 1.05 / (L + 0.05);
  return vsInk >= vsWhite ? "16 40 28" : "255 255 255";
}

/** "#ff5a1f" -> "255 90 31" for the --brand CSS variable (Tailwind alpha support). */
export function hexToRgbTriplet(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "255 90 31";
  const n = parseInt(m[1], 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}
