import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getTenant } from "@/lib/tenant";
import { getCatalog } from "@/lib/catalog";
import { MenuExplorer } from "@/components/menu-explorer";
import { Plate } from "@/components/ui";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const tenant = await getTenant();
  const { restaurants } = await getCatalog(tenant.id);
  const r = restaurants.find((x) => x.slug === slug);
  return { title: r?.name ?? "Restaurant" };
}

export default async function RestaurantPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tenant = await getTenant();
  const catalog = await getCatalog(tenant.id);
  const r = catalog.restaurants.find((x) => x.slug === slug);
  if (!r) notFound();

  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
      <Link href="/restaurants" className="text-sm font-semibold text-moss underline-offset-4 hover:underline">
        All restaurants
      </Link>
      <header className="mt-4 flex flex-wrap items-center gap-6 rounded-[2rem] bg-butter p-6 sm:p-8">
        <Plate emoji={r.emoji} image={r.image} size={104} className="!bg-white" />
        <div className="min-w-0 flex-1">
          <h1 className="text-4xl font-extrabold sm:text-5xl">{r.name}</h1>
          <p className="mt-1 text-lg">{r.cuisine} · {r.address}</p>
          {r.description && <p className="mt-2 max-w-xl text-ink/75">{r.description}</p>}
        </div>
        <dl className="flex gap-6 text-center">
          <div>
            <dt className="text-sm text-ink/70">Rating</dt>
            <dd className="text-2xl font-extrabold">★ {r.rating.toFixed(1)}</dd>
          </div>
          <div>
            <dt className="text-sm text-ink/70">Prep time</dt>
            <dd className="text-2xl font-extrabold">{r.prepTimeMin} min</dd>
          </div>
          <div>
            <dt className="text-sm text-ink/70">Status</dt>
            <dd className="text-2xl font-extrabold">{r.isOpen ? "Open" : "Closed"}</dd>
          </div>
        </dl>
      </header>
      <div className="mt-8">
        <MenuExplorer categories={catalog.categories} restaurants={catalog.restaurants} foods={catalog.foods} lockedRestaurantId={r.id} />
      </div>
    </div>
  );
}
