"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import type { CategoryDTO, FoodDTO, RestaurantDTO } from "@/lib/types";
import { FoodCard } from "./food-card";
import { Empty } from "./ui";

type Sort = "popular" | "price-asc" | "price-desc" | "fast";

export function MenuExplorer({
  categories,
  restaurants,
  foods,
  initialCategory = "all",
  lockedRestaurantId,
}: {
  categories: CategoryDTO[];
  restaurants: RestaurantDTO[];
  foods: FoodDTO[];
  initialCategory?: string;
  lockedRestaurantId?: string;
}) {
  const [cat, setCat] = useState(categories.some((c) => c.slug === initialCategory) ? initialCategory : "all");
  const [rest, setRest] = useState(lockedRestaurantId ?? "all");
  const [q, setQ] = useState("");
  const [veg, setVeg] = useState(false);
  const [sort, setSort] = useState<Sort>("popular");

  const base = useMemo(() => (lockedRestaurantId ? foods.filter((f) => f.restaurantId === lockedRestaurantId) : foods), [foods, lockedRestaurantId]);
  const catIdBySlug = useMemo(() => new Map(categories.map((c) => [c.slug, c.id])), [categories]);
  const countFor = (slug: string) => base.filter((f) => slug === "all" || f.categoryId === catIdBySlug.get(slug)).length;

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let out = base.filter(
      (f) =>
        (cat === "all" || f.categoryId === catIdBySlug.get(cat)) &&
        (rest === "all" || f.restaurantId === rest) &&
        (!veg || f.isVeg) &&
        (!needle || f.name.toLowerCase().includes(needle) || f.description.toLowerCase().includes(needle) || f.restaurantName.toLowerCase().includes(needle)),
    );
    out = [...out].sort((a, b) => {
      switch (sort) {
        case "price-asc":
          return a.priceCents - b.priceCents;
        case "price-desc":
          return b.priceCents - a.priceCents;
        case "fast":
          return a.prepTimeMin - b.prepTimeMin;
        default:
          return Number(b.featured) - Number(a.featured) || b.rating - a.rating;
      }
    });
    return out;
  }, [base, cat, rest, q, veg, sort, catIdBySlug]);

  const pills = [{ slug: "all", name: "All", emoji: "🍽️" }, ...categories.filter((c) => countFor(c.slug) > 0)];

  return (
    <div>
      <LayoutGroup id="cats">
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0" role="tablist" aria-label="Categories">
          {pills.map((p) => {
            const active = cat === p.slug;
            return (
              <button
                key={p.slug}
                role="tab"
                aria-selected={active}
                onClick={() => setCat(p.slug)}
                className={`relative shrink-0 rounded-full border px-4 py-2 text-[15px] font-bold transition-colors ${active ? "border-ink text-paper" : "border-ink/15 bg-white hover:border-ink/40"}`}
              >
                {active && <motion.span layoutId="cat-pill" className="absolute inset-0 -z-0 rounded-full bg-ink" transition={{ type: "spring", stiffness: 520, damping: 38 }} />}
                <span className="relative z-10">
                  {p.emoji} {p.name} <span className={active ? "text-paper/60" : "text-moss"}>{countFor(p.slug)}</span>
                </span>
              </button>
            );
          })}
        </div>
      </LayoutGroup>

      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto_auto]">
        <label className="relative">
          <span className="sr-only">Search dishes</span>
          <input className="input !pl-10" placeholder="Search dishes, kitchens, ingredients" value={q} onChange={(e) => setQ(e.target.value)} />
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-moss" aria-hidden>
            🔎
          </span>
        </label>

        {!lockedRestaurantId && (
          <label>
            <span className="sr-only">Restaurant</span>
            <select className="input sm:w-52" value={rest} onChange={(e) => setRest(e.target.value)}>
              <option value="all">All restaurants</option>
              {restaurants.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <label>
          <span className="sr-only">Sort by</span>
          <select className="input sm:w-44" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="popular">Most popular</option>
            <option value="fast">Fastest</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
          </select>
        </label>

        <button
          aria-pressed={veg}
          onClick={() => setVeg((v) => !v)}
          className={`btn ${veg ? "bg-leaf text-white" : "border border-ink/20 bg-white"}`}
        >
          Vegetarian
        </button>
      </div>

      <p className="mt-5 text-sm font-semibold text-moss" aria-live="polite">
        {list.length} {list.length === 1 ? "dish" : "dishes"}
      </p>

      <motion.div layout className="mt-3 grid gap-4 md:grid-cols-2">
        <AnimatePresence mode="popLayout">
          {list.map((f) => (
            <FoodCard key={f.id} food={f} />
          ))}
        </AnimatePresence>
      </motion.div>

      {list.length === 0 && (
        <Empty emoji="🥲" title="Nothing matches those filters">
          Try another category or clear the search.
        </Empty>
      )}
    </div>
  );
}

export type { RestaurantDTO };
