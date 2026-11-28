import "server-only";
import { prisma } from "./db";
import type { CategoryDTO, FoodDTO, RestaurantDTO } from "./types";

/** Everything the public storefront shows, always scoped to one tenant. */
export async function getCatalog(tenantId: string) {
  const [cats, rests, foods] = await Promise.all([
    prisma.category.findMany({
      where: { tenantId, active: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { foods: { where: { available: true, restaurant: { active: true } } } } } },
    }),
    prisma.restaurant.findMany({
      where: { tenantId, active: true },
      orderBy: [{ isOpen: "desc" }, { rating: "desc" }],
      include: { _count: { select: { foods: true } } },
    }),
    prisma.foodItem.findMany({
      where: { tenantId, restaurant: { active: true }, category: { active: true } },
      orderBy: [{ featured: "desc" }, { rating: "desc" }],
      include: { restaurant: { select: { name: true, isOpen: true } } },
    }),
  ]);

  const categories: CategoryDTO[] = cats.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    emoji: c.emoji,
    image: c.image,
    description: c.description,
    count: c._count.foods,
  }));

  const restaurants: RestaurantDTO[] = rests.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    cuisine: r.cuisine,
    emoji: r.emoji,
    image: r.image,
    description: r.description,
    address: r.address,
    rating: r.rating,
    prepTimeMin: r.prepTimeMin,
    isOpen: r.isOpen,
    lat: r.lat,
    lng: r.lng,
    foodCount: r._count.foods,
  }));

  const items: FoodDTO[] = foods.map((f) => ({
    id: f.id,
    name: f.name,
    description: f.description,
    priceCents: f.priceCents,
    emoji: f.emoji,
    image: f.image,
    isVeg: f.isVeg,
    spicy: f.spicy,
    calories: f.calories,
    prepTimeMin: f.prepTimeMin,
    rating: Math.round(f.rating * 10) / 10,
    featured: f.featured,
    available: f.available,
    categoryId: f.categoryId,
    restaurantId: f.restaurantId,
    restaurantName: f.restaurant.name,
    restaurantOpen: f.restaurant.isOpen,
  }));

  return { categories, restaurants, foods: items };
}
