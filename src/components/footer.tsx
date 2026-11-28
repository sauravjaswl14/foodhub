import Link from "next/link";
import type { PublicTenant } from "@/lib/tenant";

export function Footer({ tenant }: { tenant: PublicTenant }) {
  return (
    <footer className="mt-24 bg-ink text-paper">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="font-display text-3xl font-extrabold">{tenant.name}</div>
          <p className="mt-2 max-w-sm text-paper/70">{tenant.tagline ?? "Hot food from local kitchens, tracked to your door."}</p>
        </div>
        <nav aria-label="Explore" className="grid content-start gap-2">
          <Link href="/menu" className="hover:underline">Menu</Link>
          <Link href="/restaurants" className="hover:underline">Restaurants</Link>
          <Link href="/orders" className="hover:underline">Track an order</Link>
        </nav>
        <nav aria-label="Account" className="grid content-start gap-2">
          <Link href="/login" className="hover:underline">Sign in</Link>
          <Link href="/register" className="hover:underline">Create account</Link>
        </nav>
      </div>
      <div className="border-t border-paper/15 py-5 text-center text-sm text-paper/60">
        © {new Date().getFullYear()} {tenant.name}
      </div>
    </footer>
  );
}
