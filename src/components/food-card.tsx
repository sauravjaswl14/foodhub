"use client";

import { useState } from "react";
import { motion } from "motion/react";
import type { FoodDTO } from "@/lib/types";
import { money } from "@/lib/format";
import { toast, useCart } from "@/lib/client/stores";
import { useApp } from "./providers";
import { Heat, Plate, Veg } from "./ui";

export function FoodCard({ food }: { food: FoodDTO }) {
  const { tenant } = useApp();
  const add = useCart((s) => s.add);
  const setPending = useCart((s) => s.setPending);
  const [justAdded, setJustAdded] = useState(false);

  const blocked = !food.available || !food.restaurantOpen;
  const label = !food.available ? "Sold out" : !food.restaurantOpen ? "Closed" : justAdded ? "Added" : "Add";

  function onAdd() {
    const line = {
      foodId: food.id,
      name: food.name,
      emoji: food.emoji,
      image: food.image,
      priceCents: food.priceCents,
      restaurantId: food.restaurantId,
      restaurantName: food.restaurantName,
    };
    if (add(line) === "conflict") {
      setPending(line);
      return;
    }
    toast.ok(`Added ${food.name}`);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1100);
  }

  return (
    <motion.article
      layout
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ type: "spring", stiffness: 420, damping: 34 }}
      className={`group flex flex-col gap-3 rounded-3xl border border-ink/10 bg-sheet p-5 transition-shadow hover:shadow-lift ${blocked ? "opacity-70" : ""}`}
    >
      <div className="flex items-start gap-4">
        <Plate emoji={food.emoji} image={food.image} size={72} className="transition-transform duration-300 group-hover:rotate-[-8deg] group-hover:scale-105" />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <h3 className="text-lg font-extrabold leading-tight">{food.name}</h3>
            <span className="leader" aria-hidden />
            <span className="text-lg font-extrabold tabular-nums">{money(food.priceCents, tenant.currencySymbol)}</span>
          </div>
          <p className="mt-1 line-clamp-2 text-[15px] text-moss">{food.description}</p>
        </div>
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-moss">
        <Veg veg={food.isVeg} />
        <Heat level={food.spicy} />
        <span title="Rating">★ {food.rating.toFixed(1)}</span>
        <span>{food.prepTimeMin} min</span>
        {food.calories != null && <span>{food.calories} kcal</span>}
        <span className="truncate">{food.restaurantName}</span>
        <motion.button
          whileTap={{ scale: 0.94 }}
          onClick={onAdd}
          disabled={blocked}
          className={`ml-auto ${justAdded ? "btn-ink" : "btn-brand"} btn-sm min-w-20`}
          aria-label={`${label} ${food.name}`}
        >
          {label}
        </motion.button>
      </div>
    </motion.article>
  );
}
