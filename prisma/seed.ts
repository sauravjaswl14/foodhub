/* eslint-disable no-console */
import { PrismaClient, type OrderStatus, type Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const PASSWORD = "Password123!";

type FoodSeed = {
  n: string; // name
  d: string; // description
  p: number; // price (major units)
  e: string; // emoji
  c: string; // category slug
  r: string; // restaurant slug
  veg?: boolean;
  spicy?: number;
  cal?: number;
  feat?: boolean;
  rating?: number;
};

async function user(tenantId: string | null, email: string, name: string, role: Role, hash: string, phone?: string) {
  const existing = await prisma.user.findFirst({ where: { tenantId, email } });
  if (existing) return existing;
  return prisma.user.create({ data: { tenantId, email, name, role, passwordHash: hash, phone } });
}

async function main() {
  const hash = await bcrypt.hash(PASSWORD, 10);

  // wipe previous demo data so the seed is repeatable
  await prisma.orderEvent.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.riderLocation.deleteMany();
  await prisma.session.deleteMany();
  await prisma.foodItem.deleteMany();
  await prisma.category.deleteMany();
  await prisma.restaurant.deleteMany();
  await prisma.user.deleteMany();
  await prisma.tenant.deleteMany();

  await user(null, "super@foodhub.dev", "Platform Admin", "SUPER_ADMIN", hash);

  // =========================================================================================
  // Tenant 1 — FoodHub (San Francisco)
  // =========================================================================================
  const sf = await prisma.tenant.create({
    data: {
      slug: "foodhub",
      name: "FoodHub",
      tagline: "Everything you crave, at your door.",
      brandColor: "#ff5a1f",
      currencySymbol: "$",
      deliveryFeeCents: 299,
      taxRateBp: 875,
      centerLat: 37.7879,
      centerLng: -122.4075,
    },
  });
  const sfAdmin = await user(sf.id, "admin@foodhub.dev", "Ava Admin", "ADMIN", hash);
  const sfOwner1 = await user(sf.id, "owner@foodhub.dev", "Omar Owner", "OWNER", hash, "+1 415 555 0101");
  const sfOwner2 = await user(sf.id, "owner2@foodhub.dev", "Olivia Owner", "OWNER", hash, "+1 415 555 0102");
  const sfRider = await user(sf.id, "rider@foodhub.dev", "Rico Rider", "RIDER", hash, "+1 415 555 0199");
  const sfCustomer = await user(sf.id, "customer@foodhub.dev", "Casey Customer", "CUSTOMER", hash, "+1 415 555 0123");

  const sfCats = [
    ["burgers", "Burgers", "🍔", "Smashed, stacked and sauced"],
    ["pizza", "Pizza", "🍕", "Wood-fired, blistered, bubbling"],
    ["sushi", "Sushi", "🍣", "Fresh rolls and nigiri"],
    ["tacos", "Tacos", "🌮", "Street-style, hand-pressed tortillas"],
    ["pasta", "Pasta", "🍝", "Fresh-rolled, slow-simmered"],
    ["salads", "Salads", "🥗", "Crisp, bright and loaded"],
    ["desserts", "Desserts", "🍰", "Save room"],
    ["drinks", "Drinks", "🥤", "Shakes, sodas and sips"],
  ] as const;
  const sfCat: Record<string, string> = {};
  for (const [i, [slug, name, emoji, description]] of sfCats.entries()) {
    const c = await prisma.category.create({ data: { tenantId: sf.id, slug, name, emoji, description, sortOrder: i } });
    sfCat[slug] = c.id;
  }

  const sfRestaurants = [
    { slug: "smash-society", name: "Smash Society", cuisine: "American", emoji: "🍔", owner: sfOwner1.id, lat: 37.7899, lng: -122.4039, address: "120 Kearny St", rating: 4.8, prep: 18, description: "Double-smashed patties, house pickles, potato buns." },
    { slug: "napoli-fire", name: "Napoli Fire", cuisine: "Italian", emoji: "🍕", owner: sfOwner1.id, lat: 37.7957, lng: -122.4058, address: "88 Columbus Ave", rating: 4.7, prep: 22, description: "Neapolitan pies and handmade pasta from a 900°F oven." },
    { slug: "sora-sushi", name: "Sora Sushi", cuisine: "Japanese", emoji: "🍣", owner: sfOwner2.id, lat: 37.7841, lng: -122.4112, address: "412 Geary St", rating: 4.9, prep: 25, description: "Omakase-trained chefs, counter-quality rolls delivered." },
    { slug: "casa-taco", name: "Casa Taco", cuisine: "Mexican", emoji: "🌮", owner: sfOwner2.id, lat: 37.7812, lng: -122.4017, address: "55 Mission St", rating: 4.6, prep: 15, description: "Al pastor on the trompo, salsas made every morning." },
    { slug: "sweet-tooth-lab", name: "Sweet Tooth Lab", cuisine: "Dessert & Drinks", emoji: "🍰", owner: sfOwner2.id, lat: 37.7867, lng: -122.4001, address: "9 Stockton St", rating: 4.5, prep: 12, description: "Pastry-chef desserts, shakes and cold brew." },
  ];
  const sfRest: Record<string, string> = {};
  for (const r of sfRestaurants) {
    const row = await prisma.restaurant.create({
      data: { tenantId: sf.id, slug: r.slug, name: r.name, cuisine: r.cuisine, emoji: r.emoji, ownerId: r.owner, lat: r.lat, lng: r.lng, address: r.address, rating: r.rating, prepTimeMin: r.prep, description: r.description },
    });
    sfRest[r.slug] = row.id;
  }

  const sfFoods: FoodSeed[] = [
    { n: "Classic Smash", d: "Two smashed patties, American cheese, pickles, Society sauce.", p: 11.5, e: "🍔", c: "burgers", r: "smash-society", cal: 720, feat: true, rating: 4.9 },
    { n: "Truffle Shroom Burger", d: "Roasted mushrooms, swiss, truffle aioli, arugula.", p: 13.0, e: "🍔", c: "burgers", r: "smash-society", veg: true, cal: 640 },
    { n: "Hot Honey Chicken", d: "Crispy thigh, hot honey, slaw, brioche.", p: 12.5, e: "🐔", c: "burgers", r: "smash-society", spicy: 2, cal: 780, feat: true },
    { n: "Loaded Fries", d: "Cheese sauce, bacon, scallion, Society sauce.", p: 7.5, e: "🍟", c: "burgers", r: "smash-society", cal: 610 },
    { n: "Margherita", d: "San Marzano, fior di latte, basil, olive oil.", p: 14.0, e: "🍕", c: "pizza", r: "napoli-fire", veg: true, cal: 820, feat: true, rating: 4.8 },
    { n: "Diavola", d: "Spicy salame, chilli oil, mozzarella, oregano.", p: 16.5, e: "🌶️", c: "pizza", r: "napoli-fire", spicy: 3, cal: 940 },
    { n: "Quattro Formaggi", d: "Mozzarella, gorgonzola, fontina, parmigiano.", p: 16.0, e: "🧀", c: "pizza", r: "napoli-fire", veg: true, cal: 990 },
    { n: "Cacio e Pepe", d: "Tonnarelli, pecorino, black pepper.", p: 15.0, e: "🍝", c: "pasta", r: "napoli-fire", veg: true, cal: 700 },
    { n: "Rigatoni alla Vodka", d: "Creamy blush sauce, chilli, parmigiano.", p: 16.0, e: "🍝", c: "pasta", r: "napoli-fire", cal: 810, feat: true },
    { n: "Dragon Roll", d: "Shrimp tempura, avocado, eel, unagi glaze.", p: 17.0, e: "🍣", c: "sushi", r: "sora-sushi", cal: 520, feat: true, rating: 4.9 },
    { n: "Spicy Tuna Roll", d: "Bluefin, sriracha mayo, cucumber, tobiko.", p: 12.0, e: "🍣", c: "sushi", r: "sora-sushi", spicy: 2, cal: 380 },
    { n: "Salmon Nigiri (6)", d: "Hand-pressed rice, Atlantic salmon, wasabi.", p: 14.0, e: "🍱", c: "sushi", r: "sora-sushi", cal: 300 },
    { n: "Garden Maki", d: "Cucumber, avocado, pickled radish, sesame.", p: 9.0, e: "🥒", c: "sushi", r: "sora-sushi", veg: true, cal: 240 },
    { n: "Edamame Sea Salt", d: "Steamed, flaked salt, lemon.", p: 5.0, e: "🫛", c: "salads", r: "sora-sushi", veg: true, cal: 120 },
    { n: "Al Pastor Tacos (3)", d: "Pineapple, onion, cilantro, charred salsa roja.", p: 11.0, e: "🌮", c: "tacos", r: "casa-taco", spicy: 1, cal: 560, feat: true, rating: 4.8 },
    { n: "Baja Fish Tacos (3)", d: "Beer-battered cod, cabbage, lime crema.", p: 12.5, e: "🐟", c: "tacos", r: "casa-taco", cal: 600 },
    { n: "Veggie Birria Tacos", d: "Mushroom birria, consomé for dipping.", p: 12.0, e: "🌮", c: "tacos", r: "casa-taco", veg: true, spicy: 2, cal: 540 },
    { n: "Chips & Guac", d: "Smashed avocado, lime, fresh tortilla chips.", p: 7.0, e: "🥑", c: "salads", r: "casa-taco", veg: true, cal: 430 },
    { n: "Harvest Bowl", d: "Roasted squash, kale, quinoa, tahini dressing.", p: 11.5, e: "🥗", c: "salads", r: "sweet-tooth-lab", veg: true, cal: 410 },
    { n: "Basque Cheesecake", d: "Burnt top, creamy centre, berry compote.", p: 8.5, e: "🍰", c: "desserts", r: "sweet-tooth-lab", veg: true, cal: 520, feat: true, rating: 4.9 },
    { n: "Salted Caramel Brownie", d: "Fudgy, flaky salt, vanilla ice cream.", p: 7.5, e: "🍫", c: "desserts", r: "sweet-tooth-lab", veg: true, cal: 560 },
    { n: "Churro Bites", d: "Cinnamon sugar, dulce de leche dip.", p: 6.5, e: "🍩", c: "desserts", r: "sweet-tooth-lab", veg: true, cal: 430 },
    { n: "Vanilla Bean Shake", d: "Real vanilla, whipped cream, cherry.", p: 6.5, e: "🥤", c: "drinks", r: "sweet-tooth-lab", veg: true, cal: 610 },
    { n: "Cold Brew", d: "18-hour steep, served over ice.", p: 4.5, e: "☕", c: "drinks", r: "sweet-tooth-lab", veg: true, cal: 5 },
    { n: "Hibiscus Agua Fresca", d: "Chilled, lightly sweet, lime.", p: 4.0, e: "🍹", c: "drinks", r: "casa-taco", veg: true, cal: 90 },
  ];
  const sfFoodIds: Record<string, string> = {};
  for (const f of sfFoods) {
    const row = await prisma.foodItem.create({
      data: {
        tenantId: sf.id,
        restaurantId: sfRest[f.r],
        categoryId: sfCat[f.c],
        name: f.n,
        description: f.d,
        priceCents: Math.round(f.p * 100),
        emoji: f.e,
        isVeg: !!f.veg,
        spicy: f.spicy ?? 0,
        calories: f.cal ?? null,
        featured: !!f.feat,
        rating: f.rating ?? 4.5 + Math.random() * 0.4,
      },
    });
    sfFoodIds[f.n] = row.id;
  }

  // =========================================================================================
  // Tenant 2 — Kathmandu Eats (second brand, currency and city)
  // =========================================================================================
  const ktm = await prisma.tenant.create({
    data: {
      slug: "kathmandu",
      name: "Kathmandu Eats",
      tagline: "Momo, thali and everything Newari.",
      brandColor: "#d6336c",
      currencySymbol: "Rs",
      deliveryFeeCents: 15000,
      taxRateBp: 1300,
      centerLat: 27.7172,
      centerLng: 85.324,
    },
  });
  await user(ktm.id, "admin@kathmandu.dev", "Anita Admin", "ADMIN", hash);
  const kOwner = await user(ktm.id, "owner@kathmandu.dev", "Bikash Owner", "OWNER", hash, "+977 9800000001");
  const kRider = await user(ktm.id, "rider@kathmandu.dev", "Sujan Rider", "RIDER", hash, "+977 9800000002");
  const kCustomer = await user(ktm.id, "customer@kathmandu.dev", "Sita Customer", "CUSTOMER", hash, "+977 9800000003");

  const kCats = [
    ["momo", "Momo", "🥟", "Steamed, fried, jhol and kothey"],
    ["thali", "Thali & Sets", "🍛", "Dal bhat, Newari khaja and more"],
    ["noodles", "Noodles", "🍜", "Thukpa, chowmein and chatpate"],
    ["snacks", "Snacks", "🥙", "Sekuwa, choila and street bites"],
    ["sweets", "Sweets", "🍮", "Yomari, lalmohan and sel roti"],
    ["drinks", "Drinks", "🧋", "Masala chiya, lassi and more"],
  ] as const;
  const kCat: Record<string, string> = {};
  for (const [i, [slug, name, emoji, description]] of kCats.entries()) {
    const c = await prisma.category.create({ data: { tenantId: ktm.id, slug, name, emoji, description, sortOrder: i } });
    kCat[slug] = c.id;
  }
  const kRestaurants = [
    { slug: "newa-momo-house", name: "Newa Momo House", cuisine: "Newari", emoji: "🥟", lat: 27.7149, lng: 85.3123, address: "Thamel Marg", rating: 4.8, prep: 18, description: "Hand-folded momo and Newari classics since 1998." },
    { slug: "thakali-kitchen", name: "Thakali Kitchen", cuisine: "Thakali", emoji: "🍛", lat: 27.7214, lng: 85.3322, address: "Durbar Marg", rating: 4.7, prep: 22, description: "Authentic Thakali dal bhat with jimbu-tempered dal." },
    { slug: "patan-sweets", name: "Patan Sweets & Chiya", cuisine: "Sweets & Tea", emoji: "🍮", lat: 27.6766, lng: 85.3188, address: "Patan Durbar Square", rating: 4.6, prep: 10, description: "Yomari, sel roti and the best masala chiya in Lalitpur." },
  ];
  const kRest: Record<string, string> = {};
  for (const r of kRestaurants) {
    const row = await prisma.restaurant.create({
      data: { tenantId: ktm.id, slug: r.slug, name: r.name, cuisine: r.cuisine, emoji: r.emoji, ownerId: kOwner.id, lat: r.lat, lng: r.lng, address: r.address, rating: r.rating, prepTimeMin: r.prep, description: r.description },
    });
    kRest[r.slug] = row.id;
  }
  const kFoods: FoodSeed[] = [
    { n: "Buff Steam Momo (10)", d: "Juicy buffalo filling, tomato-sesame achar.", p: 220, e: "🥟", c: "momo", r: "newa-momo-house", spicy: 1, cal: 420, feat: true, rating: 4.9 },
    { n: "Chicken Jhol Momo", d: "Momo swimming in warm sesame-tomato jhol.", p: 260, e: "🥟", c: "momo", r: "newa-momo-house", spicy: 2, cal: 480, feat: true },
    { n: "Veg Kothey Momo", d: "Pan-fried crescent momo, cabbage & paneer.", p: 200, e: "🥟", c: "momo", r: "newa-momo-house", veg: true, cal: 390 },
    { n: "Chicken C-Momo", d: "Tossed in spicy chilli-garlic sauce.", p: 290, e: "🌶️", c: "momo", r: "newa-momo-house", spicy: 3, cal: 520 },
    { n: "Newari Khaja Set", d: "Chiura, bhutan, choila, aloo achar, bara.", p: 450, e: "🍽️", c: "thali", r: "newa-momo-house", spicy: 2, cal: 780, feat: true },
    { n: "Thakali Dal Bhat Set", d: "Rice, jimbu dal, gundruk, saag, tarkari, pickle.", p: 520, e: "🍛", c: "thali", r: "thakali-kitchen", veg: true, cal: 850, feat: true, rating: 4.8 },
    { n: "Mutton Thakali Set", d: "Dal bhat with slow-cooked mutton curry.", p: 780, e: "🍛", c: "thali", r: "thakali-kitchen", spicy: 2, cal: 1020 },
    { n: "Chicken Thukpa", d: "Himalayan noodle soup with bone broth.", p: 280, e: "🍜", c: "noodles", r: "thakali-kitchen", spicy: 1, cal: 460 },
    { n: "Veg Chowmein", d: "Wok-tossed noodles, cabbage, carrot, spring onion.", p: 190, e: "🍝", c: "noodles", r: "thakali-kitchen", veg: true, cal: 510 },
    { n: "Buff Sekuwa", d: "Charcoal-grilled marinated buffalo skewers.", p: 340, e: "🍢", c: "snacks", r: "thakali-kitchen", spicy: 2, cal: 430 },
    { n: "Chatpate", d: "Puffed rice, chilli, lime, onion, peanuts.", p: 120, e: "🥙", c: "snacks", r: "patan-sweets", veg: true, spicy: 2, cal: 260 },
    { n: "Yomari (2)", d: "Steamed rice dumplings with chaku & sesame.", p: 160, e: "🍡", c: "sweets", r: "patan-sweets", veg: true, cal: 340, feat: true, rating: 4.9 },
    { n: "Sel Roti (4)", d: "Crisp-ring rice bread, lightly sweet.", p: 140, e: "🍩", c: "sweets", r: "patan-sweets", veg: true, cal: 380 },
    { n: "Lalmohan (3)", d: "Syrup-soaked milk dumplings.", p: 150, e: "🍮", c: "sweets", r: "patan-sweets", veg: true, cal: 400 },
    { n: "Masala Chiya", d: "Milk tea brewed with cardamom, ginger and clove.", p: 60, e: "🍵", c: "drinks", r: "patan-sweets", veg: true, cal: 90 },
    { n: "Mango Lassi", d: "Thick, chilled, sweetened with ripe mango.", p: 150, e: "🧋", c: "drinks", r: "patan-sweets", veg: true, cal: 230 },
  ];
  const kFoodIds: Record<string, string> = {};
  for (const f of kFoods) {
    const row = await prisma.foodItem.create({
      data: {
        tenantId: ktm.id,
        restaurantId: kRest[f.r],
        categoryId: kCat[f.c],
        name: f.n,
        description: f.d,
        priceCents: Math.round(f.p * 100),
        emoji: f.e,
        isVeg: !!f.veg,
        spicy: f.spicy ?? 0,
        calories: f.cal ?? null,
        featured: !!f.feat,
        rating: f.rating ?? 4.5 + Math.random() * 0.4,
      },
    });
    kFoodIds[f.n] = row.id;
  }

  // =========================================================================================
  // Demo orders: one on the road (live tracking), one delivered (history)
  // =========================================================================================
  async function demoOrder(opts: {
    tenantId: string; slug: string; customerId: string; riderId: string; restaurantId: string;
    rLat: number; rLng: number; lat: number; lng: number; address: string;
    items: { id: string; name: string; emoji: string; price: number; qty: number }[];
    deliveryFeeCents: number; taxBp: number; status: "DISPATCHED" | "DELIVERED"; number: string; minsAgo: number;
  }) {
    const subtotal = opts.items.reduce((s, i) => s + i.price * 100 * i.qty, 0);
    const tax = Math.round((subtotal * opts.taxBp) / 10000);
    const created = new Date(Date.now() - opts.minsAgo * 60_000);
    const at = (m: number) => new Date(created.getTime() + m * 60_000);
    const o = await prisma.order.create({
      data: {
        tenantId: opts.tenantId, number: opts.number, customerId: opts.customerId, restaurantId: opts.restaurantId,
        riderId: opts.riderId, status: opts.status, paymentMethod: "COD",
        paymentStatus: opts.status === "DELIVERED" ? "PAID" : "PENDING",
        subtotalCents: subtotal, deliveryFeeCents: opts.deliveryFeeCents, taxCents: tax,
        totalCents: subtotal + opts.deliveryFeeCents + tax,
        address: opts.address, lat: opts.lat, lng: opts.lng, etaMinutes: opts.status === "DELIVERED" ? 0 : 12,
        createdAt: created, deliveredAt: opts.status === "DELIVERED" ? at(34) : null,
        items: { create: opts.items.map((i) => ({ foodId: i.id, name: i.name, emoji: i.emoji, unitPriceCents: Math.round(i.price * 100), quantity: i.qty })) },
      },
    });
    const flow: OrderStatus[] = ["PLACED", "RECEIVED", "PREPARING", "READY", "DISPATCHED", ...(opts.status === "DELIVERED" ? (["DELIVERED"] as OrderStatus[]) : [])];
    const mins = [0, 2, 5, 17, 20, 34];
    await prisma.orderEvent.createMany({
      data: flow.map((s, i) => ({ orderId: o.id, status: s, createdAt: at(mins[i]), note: null })),
    });
    return o;
  }

  await demoOrder({
    tenantId: sf.id, slug: "foodhub", customerId: sfCustomer.id, riderId: sfRider.id, restaurantId: sfRest["smash-society"],
    rLat: 37.7899, rLng: -122.4039, lat: 37.7766, lng: -122.4177, address: "1 Market Plaza, Apt 4B, San Francisco",
    items: [{ id: sfFoodIds["Classic Smash"], name: "Classic Smash", emoji: "🍔", price: 11.5, qty: 2 }, { id: sfFoodIds["Loaded Fries"], name: "Loaded Fries", emoji: "🍟", price: 7.5, qty: 1 }],
    deliveryFeeCents: 299, taxBp: 875, status: "DISPATCHED", number: "FO-DEMO01", minsAgo: 24,
  });
  await prisma.riderLocation.create({ data: { riderId: sfRider.id, lat: 37.7845, lng: -122.4098, heading: 215, speedKmh: 21 } });

  await demoOrder({
    tenantId: sf.id, slug: "foodhub", customerId: sfCustomer.id, riderId: sfRider.id, restaurantId: sfRest["sora-sushi"],
    rLat: 37.7841, rLng: -122.4112, lat: 37.7766, lng: -122.4177, address: "1 Market Plaza, Apt 4B, San Francisco",
    items: [{ id: sfFoodIds["Dragon Roll"], name: "Dragon Roll", emoji: "🍣", price: 17, qty: 1 }],
    deliveryFeeCents: 299, taxBp: 875, status: "DELIVERED", number: "FO-DEMO00", minsAgo: 60 * 26,
  });

  await demoOrder({
    tenantId: ktm.id, slug: "kathmandu", customerId: kCustomer.id, riderId: kRider.id, restaurantId: kRest["newa-momo-house"],
    rLat: 27.7149, rLng: 85.3123, lat: 27.7089, lng: 85.3206, address: "Jhamsikhel, Lalitpur",
    items: [{ id: kFoodIds["Buff Steam Momo (10)"], name: "Buff Steam Momo (10)", emoji: "🥟", price: 220, qty: 2 }],
    deliveryFeeCents: 15000, taxBp: 1300, status: "DISPATCHED", number: "KA-DEMO01", minsAgo: 22,
  });
  await prisma.riderLocation.create({ data: { riderId: kRider.id, lat: 27.7131, lng: 85.3158, heading: 120, speedKmh: 18 } });

  console.log("\n✅ Seeded.\n");
  console.log("   All accounts use the password:", PASSWORD, "\n");
  console.log("   Platform   super@foodhub.dev");
  console.log("   FoodHub    admin@ / owner@ / owner2@ / rider@ / customer@  foodhub.dev      (http://localhost:3000)");
  console.log("   Kathmandu  admin@ / owner@ / rider@ / customer@            kathmandu.dev    (http://kathmandu.localhost:3000 or ?tenant=kathmandu)\n");
  void sfAdmin;
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
