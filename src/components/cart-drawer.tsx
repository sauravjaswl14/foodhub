"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cartCount, cartSubtotal, useCart, useMounted } from "@/lib/client/stores";
import { money } from "@/lib/format";
import { useApp } from "./providers";
import { Plate } from "./ui";

export function CartDrawer() {
  const { tenant, user } = useApp();
  const router = useRouter();
  const mounted = useMounted();
  const { lines, open, setOpen, setQty, remove, clear } = useCart();
  const sub = cartSubtotal(lines);
  const tax = Math.round((sub * tenant.taxRateBp) / 10000);
  const total = lines.length ? sub + tenant.deliveryFeeCents + tax : 0;
  const sym = tenant.currencySymbol;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  function checkout() {
    setOpen(false);
    router.push(user ? "/checkout" : "/login?next=/checkout");
  }

  if (!mounted) return null;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70] bg-ink/45 backdrop-blur-[2px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}
        >
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Your cart"
            className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-paper shadow-lift"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 340, damping: 38 }}
          >
            <div className="flex items-center justify-between border-b border-ink/10 px-6 py-5">
              <div>
                <h2 className="text-2xl font-extrabold">Your cart</h2>
                {lines.length > 0 && <p className="text-sm text-moss">from {lines[0].restaurantName}</p>}
              </div>
              <button onClick={() => setOpen(false)} aria-label="Close cart" className="grid h-10 w-10 place-items-center rounded-full border border-ink/20 hover:bg-ink/5">
                ✕
              </button>
            </div>

            {lines.length === 0 ? (
              <div className="grid flex-1 place-items-center px-8 text-center">
                <div>
                  <div className="text-6xl" aria-hidden>
                    🥡
                  </div>
                  <h3 className="mt-3 text-xl font-bold">Nothing here yet</h3>
                  <p className="mt-1 text-moss">Add something delicious from the menu.</p>
                  <button
                    className="btn-brand mt-5"
                    onClick={() => {
                      setOpen(false);
                      router.push("/menu");
                    }}
                  >
                    Browse the menu
                  </button>
                </div>
              </div>
            ) : (
              <>
                <ul className="flex-1 divide-y divide-ink/10 overflow-y-auto px-6">
                  <AnimatePresence initial={false}>
                    {lines.map((l) => (
                      <motion.li
                        key={l.foodId}
                        layout
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="flex items-center gap-3 py-4">
                          <Plate emoji={l.emoji} image={l.image} size={52} />
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-bold">{l.name}</div>
                            <div className="text-sm text-moss">{money(l.priceCents, sym)} each</div>
                          </div>
                          <div className="flex items-center rounded-full border border-ink/20 bg-white">
                            <button className="h-8 w-8 rounded-full text-lg hover:bg-ink/5" aria-label={`Remove one ${l.name}`} onClick={() => setQty(l.foodId, l.quantity - 1)}>
                              −
                            </button>
                            <span className="w-6 text-center text-sm font-bold tabular-nums" aria-live="polite">
                              {l.quantity}
                            </span>
                            <button className="h-8 w-8 rounded-full text-lg hover:bg-ink/5" aria-label={`Add one ${l.name}`} onClick={() => setQty(l.foodId, l.quantity + 1)}>
                              +
                            </button>
                          </div>
                          <div className="w-16 text-right font-bold tabular-nums">{money(l.priceCents * l.quantity, sym)}</div>
                          <button className="text-moss hover:text-red-600" aria-label={`Remove ${l.name}`} onClick={() => remove(l.foodId)}>
                            ✕
                          </button>
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>

                <div className="space-y-2 border-t border-ink/10 bg-white px-6 py-5">
                  <Row label="Subtotal" value={money(sub, sym)} />
                  <Row label="Delivery" value={money(tenant.deliveryFeeCents, sym)} />
                  <Row label={`Tax (${(tenant.taxRateBp / 100).toFixed(2).replace(/\.?0+$/, "")}%)`} value={money(tax, sym)} />
                  <div className="flex items-baseline justify-between pt-2 text-xl font-extrabold">
                    <span>Total</span>
                    <span className="tabular-nums">{money(total, sym)}</span>
                  </div>
                  <button className="btn-brand mt-3 w-full !py-3.5 text-base" onClick={checkout}>
                    {user ? `Checkout · ${cartCount(lines)} items` : "Sign in to order"}
                  </button>
                  <button className="w-full text-center text-sm text-moss underline-offset-4 hover:underline" onClick={clear}>
                    Empty cart
                  </button>
                </div>
              </>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-2 text-[15px]">
      <span>{label}</span>
      <span className="leader" />
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
