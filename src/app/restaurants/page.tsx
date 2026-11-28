import type { Metadata } from "next";
import { getTenant } from "@/lib/tenant";
import { getCatalog } from "@/lib/catalog";
import { RestaurantCard } from "@/components/restaurant-card";
import { Empty } from "@/components/ui";

export const metadata: Metadata = { title: "Restaurants" };

export default async function RestaurantsPage() {
  const tenant = await getTenant();
  const { restaurants } = await getCatalog(tenant.id);
  return (
    <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6">
      <h1 className="text-5xl font-extrabold sm:text-6xl">Restaurants</h1>
      <p className="mb-8 mt-3 max-w-xl text-lg text-moss">{restaurants.length} kitchens cooking for {tenant.name} right now.</p>
      {restaurants.length === 0 ? (
        <Empty emoji="🏪" title="No restaurants yet">An admin can add them from the dashboard.</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {restaurants.map((r) => (
            <RestaurantCard key={r.id} r={r} />
          ))}
        </div>
      )}
    </div>
  );
}
