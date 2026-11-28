// Plain, serialisable shapes passed from server components to client components.

export type CategoryDTO = {
  id: string;
  slug: string;
  name: string;
  emoji: string;
  image: string | null;
  description: string | null;
  count: number;
};

export type RestaurantDTO = {
  id: string;
  slug: string;
  name: string;
  cuisine: string;
  emoji: string;
  image: string | null;
  description: string | null;
  address: string;
  rating: number;
  prepTimeMin: number;
  isOpen: boolean;
  lat: number;
  lng: number;
  foodCount: number;
};

export type FoodDTO = {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  emoji: string;
  image: string | null;
  isVeg: boolean;
  spicy: number;
  calories: number | null;
  prepTimeMin: number;
  rating: number;
  featured: boolean;
  available: boolean;
  categoryId: string;
  restaurantId: string;
  restaurantName: string;
  restaurantOpen: boolean;
};
