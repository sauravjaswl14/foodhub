import type { Metadata } from "next";
import { getTenant } from "@/lib/tenant";
import { getCatalog } from "@/lib/catalog";
import { MenuExplorer } from "@/components/menu-explorer";

export const metadata: Metadata = { title: "Menu" };

export default async function MenuPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const tenant = await getTenant();
  const { category } = await searchParams;
  const { categories, restaurants, foods } = await getCatalog(tenant.id);

  return (
    <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6">
      <h1 className="text-5xl font-extrabold sm:text-6xl">The menu</h1>
      <p className="mb-8 mt-3 max-w-xl text-lg text-moss">Everything from every kitchen on {tenant.name}. Add what you like; you only sign in at checkout.</p>
      <MenuExplorer categories={categories} restaurants={restaurants} foods={foods} initialCategory={category} />
    </div>
  );
}
