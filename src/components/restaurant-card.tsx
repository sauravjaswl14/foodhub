import Link from "next/link";
import type { RestaurantDTO } from "@/lib/types";
import { Plate } from "./ui";

export function RestaurantCard({ r }: { r: RestaurantDTO }) {
  return (
    <Link
      href={`/restaurants/${r.slug}`}
      className="group flex flex-col gap-4 rounded-3xl border border-ink/10 bg-sheet p-5 transition hover:-translate-y-1 hover:shadow-lift"
    >
      <div className="flex items-start gap-4">
        <Plate emoji={r.emoji} image={r.image} size={64} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-xl font-extrabold">{r.name}</h3>
          <p className="text-sm text-moss">{r.cuisine}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${r.isOpen ? "bg-leaf/15 text-leaf" : "bg-ink/10 text-moss"}`}
        >
          {r.isOpen ? "Open" : "Closed"}
        </span>
      </div>
      {r.description && <p className="line-clamp-2 text-[15px] text-moss">{r.description}</p>}
      <div className="mt-auto flex items-center gap-4 text-sm font-semibold">
        <span>★ {r.rating.toFixed(1)}</span>
        <span>{r.prepTimeMin} min prep</span>
        <span className="text-moss">{r.foodCount} dishes</span>
        <span className="ml-auto underline-offset-4 group-hover:underline">View menu</span>
      </div>
    </Link>
  );
}
