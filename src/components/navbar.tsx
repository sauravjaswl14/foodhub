"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useApp } from "./providers";
import { cartCount, toast, useCart, useMounted } from "@/lib/client/stores";
import { api, errMsg } from "@/lib/client/api";
import { ROLE_LABEL } from "@/lib/enums";

export function Navbar() {
  const { tenant, user } = useApp();
  const path = usePathname();
  const router = useRouter();
  const mounted = useMounted();
  const count = useCart((s) => cartCount(s.lines));
  const setOpen = useCart((s) => s.setOpen);
  const [menu, setMenu] = useState(false);

  const home = !user
    ? null
    : user.role === "SUPER_ADMIN"
      ? { href: "/platform", label: "Platform" }
      : user.role === "ADMIN" || user.role === "OWNER"
        ? { href: "/dashboard", label: "Dashboard" }
        : user.role === "RIDER"
          ? { href: "/rider", label: "Rider console" }
          : null;

  const links = [
    { href: "/menu", label: "Menu" },
    { href: "/restaurants", label: "Restaurants" },
    ...(user ? [{ href: "/orders", label: "My orders" }] : []),
    ...(home ? [home] : []),
  ];

  async function logout() {
    try {
      await api("/api/auth/logout", { method: "POST", body: {} });
      toast.info("Signed out");
      setMenu(false);
      router.push("/");
      router.refresh();
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  return (
    <header className="sticky top-0 z-50 border-b border-ink/10 bg-paper/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 font-display text-2xl font-extrabold tracking-tight" onClick={() => setMenu(false)}>
          <span className="grid h-9 w-9 place-items-center rounded-full bg-brand text-lg text-on-brand shadow-pop" aria-hidden>
            🍴
          </span>
          {tenant.name}
        </Link>

        <nav className="ml-6 hidden items-center gap-1 md:flex" aria-label="Main">
          {links.map((l) => {
            const active = path === l.href || path.startsWith(l.href + "/");
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`relative rounded-full px-3.5 py-1.5 text-[15px] font-semibold transition ${active ? "text-ink" : "text-moss hover:text-ink"}`}
              >
                {active && <motion.span layoutId="nav-pill" className="absolute inset-0 -z-10 rounded-full bg-butter" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
                {l.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <div className="hidden items-center gap-3 md:flex">
              <div className="text-right leading-tight">
                <div className="text-sm font-bold">{user.name}</div>
                <div className="text-xs text-moss">{ROLE_LABEL[user.role]}</div>
              </div>
              <button onClick={logout} className="btn-ghost btn-sm">
                Sign out
              </button>
            </div>
          ) : (
            <div className="hidden items-center gap-2 md:flex">
              <Link href={`/login?next=${encodeURIComponent(path)}`} className="btn-ghost btn-sm">
                Sign in
              </Link>
              <Link href="/register" className="btn-brand btn-sm">
                Create account
              </Link>
            </div>
          )}

          <button onClick={() => setOpen(true)} className="btn-ink relative !px-4" aria-label={`Open cart, ${mounted ? count : 0} items`}>
            <span aria-hidden>🛒</span>
            <span className="hidden sm:inline">Cart</span>
            <AnimatePresence mode="popLayout">
              {mounted && count > 0 && (
                <motion.span
                  key={count}
                  initial={{ scale: 0.4, y: -6 }}
                  animate={{ scale: 1, y: 0 }}
                  exit={{ scale: 0.4, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 600, damping: 20 }}
                  className="grid min-w-6 place-items-center rounded-full bg-brand px-1.5 text-xs font-extrabold text-on-brand"
                >
                  {count}
                </motion.span>
              )}
            </AnimatePresence>
          </button>

          <button
            className="grid h-10 w-10 place-items-center rounded-full border border-ink/20 md:hidden"
            aria-label="Toggle menu"
            aria-expanded={menu}
            onClick={() => setMenu((m) => !m)}
          >
            {menu ? "✕" : "☰"}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {menu && (
          <motion.nav
            aria-label="Mobile"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-ink/10 bg-paper md:hidden"
          >
            <div className="flex flex-col gap-1 p-4">
              {links.map((l) => (
                <Link key={l.href} href={l.href} onClick={() => setMenu(false)} className="rounded-xl px-3 py-3 text-lg font-bold hover:bg-butter/60">
                  {l.label}
                </Link>
              ))}
              {user ? (
                <button onClick={logout} className="btn-ghost mt-2">
                  Sign out ({user.name})
                </button>
              ) : (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Link href="/login" onClick={() => setMenu(false)} className="btn-ghost">
                    Sign in
                  </Link>
                  <Link href="/register" onClick={() => setMenu(false)} className="btn-brand">
                    Create account
                  </Link>
                </div>
              )}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
