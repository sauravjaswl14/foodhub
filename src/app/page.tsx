import Link from "next/link";
import { getTenant } from "@/lib/tenant";
import { getCurrentUser } from "@/lib/auth/session";
import { getCatalog } from "@/lib/catalog";
import { Hero } from "@/components/landing/hero";
import { CategoryGrid } from "@/components/landing/category-grid";
import { DeliverySection } from "@/components/landing/delivery-section";
import { FoodCard } from "@/components/food-card";
import { RestaurantCard } from "@/components/restaurant-card";

export default async function Home() {
  const tenant = await getTenant();
  const [user, { categories, restaurants, foods }] = await Promise.all([getCurrentUser(), getCatalog(tenant.id)]);
  const featured = foods.filter((f) => f.featured).slice(0, 8);
  const shown = featured.length >= 4 ? featured : foods.slice(0, 8);

  return (
    <>
      <Hero tagline={tenant.tagline} loggedIn={!!user} kitchens={restaurants.length} dishes={foods.length} />

      <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
        <div className="mb-8 flex items-end justify-between gap-4">
          <h2 className="text-4xl font-extrabold sm:text-5xl">What are you craving?</h2>
          <Link href="/menu" className="hidden text-sm font-bold underline underline-offset-4 sm:block">
            Full menu
          </Link>
        </div>
        {categories.length ? <CategoryGrid categories={categories} /> : <p className="text-moss">No categories yet.</p>}
      </section>

      <section className="mx-auto mt-24 max-w-7xl px-4 sm:px-6">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-4xl font-extrabold sm:text-5xl">Today&apos;s menu board</h2>
            <p className="mt-2 max-w-lg text-moss">Crowd favourites from kitchens near you. Browse freely; you&apos;ll sign in when you&apos;re ready to order.</p>
          </div>
          <Link href="/menu" className="btn-ghost btn-sm hidden sm:inline-flex">
            See everything
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {shown.map((f) => (
            <FoodCard key={f.id} food={f} />
          ))}
        </div>
      </section>

      <DeliverySection brandColor={tenant.brandColor} />

      <section className="mx-auto mt-24 max-w-7xl px-4 sm:px-6">
        <div className="mb-8 flex items-end justify-between gap-4">
          <h2 className="text-4xl font-extrabold sm:text-5xl">Kitchens on {tenant.name}</h2>
          <Link href="/restaurants" className="hidden text-sm font-bold underline underline-offset-4 sm:block">
            All restaurants
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {restaurants.slice(0, 6).map((r) => (
            <RestaurantCard key={r.id} r={r} />
          ))}
        </div>
      </section>

      {!user && (
        <section className="mx-auto mt-24 max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col items-start gap-6 rounded-[2rem] bg-butter p-8 sm:p-12 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-3xl font-extrabold sm:text-4xl">Ready to order?</h2>
              <p className="mt-2 max-w-md text-ink/75">Create a free account to check out, save your orders and track every delivery.</p>
            </div>
            <div className="flex gap-3">
              <Link href="/register" className="btn-ink !px-7 !py-3.5 text-base">
                Create account
              </Link>
              <Link href="/login" className="btn-ghost !border-ink/40 !px-7 !py-3.5 text-base">
                Sign in
              </Link>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
