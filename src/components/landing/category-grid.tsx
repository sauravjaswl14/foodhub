"use client";

import Link from "next/link";
import { motion } from "motion/react";
import type { CategoryDTO } from "@/lib/types";
import { Plate } from "../ui";

export function CategoryGrid({ categories }: { categories: CategoryDTO[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
      {categories.map((c) => (
        <li key={c.id}>
          <motion.div whileHover={{ y: -6, rotate: -1.2 }} whileTap={{ scale: 0.97 }} transition={{ type: "spring", stiffness: 420, damping: 24 }}>
            <Link
              href={`/menu?category=${c.slug}`}
              className="flex h-full flex-col gap-4 rounded-3xl border border-ink/10 bg-sheet p-5 hover:shadow-lift"
            >
              <Plate emoji={c.emoji} image={c.image} size={68} />
              <div>
                <div className="text-xl font-extrabold">{c.name}</div>
                <div className="text-sm text-moss">{c.count} {c.count === 1 ? "dish" : "dishes"}</div>
              </div>
            </Link>
          </motion.div>
        </li>
      ))}
    </ul>
  );
}
