import { z } from "zod";

const emptyToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

export const optionalUrl = z.preprocess(emptyToNull, z.string().url().max(500).nullable().optional());
export const optionalText = (max: number) => z.preprocess(emptyToNull, z.string().trim().max(max).nullable().optional());
const emoji = z.string().trim().min(1).max(8);

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(160),
  password: z.string().min(8, "Use at least 8 characters").max(72),
  phone: optionalText(30),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(72),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: optionalText(300),
  emoji: emoji.default("🍴"),
  image: optionalUrl,
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  active: z.boolean().default(true),
});

export const restaurantSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: optionalText(500),
  cuisine: z.string().trim().min(2).max(60).default("Mixed"),
  emoji: emoji.default("🍽️"),
  image: optionalUrl,
  address: z.string().trim().min(3).max(200),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  prepTimeMin: z.coerce.number().int().min(1).max(180).default(20),
  isOpen: z.boolean().default(true),
  active: z.boolean().default(true),
  ownerId: z.preprocess(emptyToNull, z.string().nullable().optional()),
});

export const foodSchema = z.object({
  restaurantId: z.string().min(1),
  categoryId: z.string().min(1),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(400).default(""),
  /** price in major units (e.g. 12.5) – converted to cents on the server */
  price: z.coerce.number().positive().max(100000),
  emoji: emoji.default("🍽️"),
  image: optionalUrl,
  isVeg: z.boolean().default(false),
  spicy: z.coerce.number().int().min(0).max(3).default(0),
  calories: z.preprocess(emptyToNull, z.coerce.number().int().min(0).max(10000).nullable().optional()),
  prepTimeMin: z.coerce.number().int().min(1).max(180).default(15),
  featured: z.boolean().default(false),
  available: z.boolean().default(true),
});

export const settingsSchema = z.object({
  name: z.string().trim().min(2).max(60),
  tagline: optionalText(140),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #ff5a1f"),
  currencySymbol: z.string().trim().min(1).max(4),
  deliveryFee: z.coerce.number().min(0).max(1000),
  taxRatePercent: z.coerce.number().min(0).max(50),
  centerLat: z.coerce.number().min(-90).max(90),
  centerLng: z.coerce.number().min(-180).max(180),
});

export const staffRoles = ["ADMIN", "OWNER", "RIDER", "CUSTOMER"] as const;

export const userCreateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(72),
  phone: optionalText(30),
  role: z.enum(staffRoles),
});

export const userUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  role: z.enum(staffRoles).optional(),
  active: z.boolean().optional(),
  password: z.string().min(8).max(72).optional(),
});

export const tenantCreateSchema = z.object({
  name: z.string().trim().min(2).max(60),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-]{1,40}$/, "Lowercase letters, numbers and dashes"),
  tagline: optionalText(140),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#ff5a1f"),
  currencySymbol: z.string().trim().min(1).max(4).default("$"),
  centerLat: z.coerce.number().min(-90).max(90).default(37.7749),
  centerLng: z.coerce.number().min(-180).max(180).default(-122.4194),
  adminName: z.string().trim().min(2).max(80),
  adminEmail: z.string().trim().toLowerCase().email(),
  adminPassword: z.string().min(8).max(72),
});

export const tenantUpdateSchema = z.object({
  active: z.boolean().optional(),
  name: z.string().trim().min(2).max(60).optional(),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  domain: z.preprocess(emptyToNull, z.string().trim().toLowerCase().max(200).nullable().optional()),
});

export const orderCreateSchema = z.object({
  items: z
    .array(z.object({ foodId: z.string().min(1), quantity: z.coerce.number().int().min(1).max(20) }))
    .min(1)
    .max(40),
  address: z.string().trim().min(5, "Enter a delivery address").max(240),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  phone: optionalText(30),
  notes: optionalText(300),
  paymentMethod: z.enum(["COD", "CARD"]).default("COD"),
});

export const orderStatusSchema = z.object({
  status: z.enum(["RECEIVED", "PREPARING", "READY", "DISPATCHED", "DELIVERED", "CANCELLED"]),
  note: optionalText(200),
});

export const locationSchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  heading: z.coerce.number().min(0).max(360).optional(),
  speedKmh: z.coerce.number().min(0).max(200).optional(),
});

export function slugify(s: string) {
  return (
    s
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/[\s_]+/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 50) || "item"
  );
}
