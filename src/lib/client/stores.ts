"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useEffect, useState } from "react";

// ------------------------------------------------------------------ cart
export type CartLine = {
  foodId: string;
  name: string;
  emoji: string;
  image: string | null;
  priceCents: number;
  quantity: number;
  restaurantId: string;
  restaurantName: string;
};

type CartState = {
  tenantSlug: string | null;
  lines: CartLine[];
  open: boolean;
  /** an item the customer tried to add from a different restaurant – waiting for confirmation */
  pending: Omit<CartLine, "quantity"> | null;
  setPending: (l: Omit<CartLine, "quantity"> | null) => void;
  setOpen: (v: boolean) => void;
  bindTenant: (slug: string) => void;
  /** returns "conflict" when the cart already holds another restaurant's food */
  add: (line: Omit<CartLine, "quantity">, qty?: number) => "ok" | "conflict";
  replaceWith: (line: Omit<CartLine, "quantity">) => void;
  setQty: (foodId: string, qty: number) => void;
  remove: (foodId: string) => void;
  clear: () => void;
};

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      tenantSlug: null,
      lines: [],
      open: false,
      pending: null,
      setPending: (pending) => set({ pending }),
      setOpen: (open) => set({ open }),
      bindTenant: (slug) => {
        // a cart never leaks between tenants
        if (get().tenantSlug !== slug) set({ tenantSlug: slug, lines: [] });
      },
      add: (line, qty = 1) => {
        const { lines } = get();
        if (lines.length && lines[0].restaurantId !== line.restaurantId) return "conflict";
        const found = lines.find((l) => l.foodId === line.foodId);
        set({
          lines: found
            ? lines.map((l) => (l.foodId === line.foodId ? { ...l, quantity: Math.min(20, l.quantity + qty) } : l))
            : [...lines, { ...line, quantity: qty }],
        });
        return "ok";
      },
      replaceWith: (line) => set({ lines: [{ ...line, quantity: 1 }] }),
      setQty: (foodId, qty) =>
        set({
          lines: get()
            .lines.map((l) => (l.foodId === foodId ? { ...l, quantity: Math.min(20, qty) } : l))
            .filter((l) => l.quantity > 0),
        }),
      remove: (foodId) => set({ lines: get().lines.filter((l) => l.foodId !== foodId) }),
      clear: () => set({ lines: [] }),
    }),
    {
      name: "foodhub-cart",
      partialize: (s) => ({ tenantSlug: s.tenantSlug, lines: s.lines }),
    },
  ),
);

export const cartCount = (lines: CartLine[]) => lines.reduce((n, l) => n + l.quantity, 0);
export const cartSubtotal = (lines: CartLine[]) => lines.reduce((n, l) => n + l.quantity * l.priceCents, 0);

// ------------------------------------------------------------------ toasts
export type Toast = { id: number; message: string; kind: "ok" | "error" | "info" };
let seq = 1;

export const useToasts = create<{ items: Toast[]; push: (m: string, k?: Toast["kind"]) => void; dismiss: (id: number) => void }>(
  (set, get) => ({
    items: [],
    push: (message, kind = "ok") => {
      const id = seq++;
      set({ items: [...get().items.slice(-3), { id, message, kind }] });
      setTimeout(() => get().dismiss(id), 3800);
    },
    dismiss: (id) => set({ items: get().items.filter((t) => t.id !== id) }),
  }),
);

export const toast = {
  ok: (m: string) => useToasts.getState().push(m, "ok"),
  error: (m: string) => useToasts.getState().push(m, "error"),
  info: (m: string) => useToasts.getState().push(m, "info"),
};

// ------------------------------------------------------------------ hooks
/** true after first client render – avoids hydration mismatches for persisted state */
export function useMounted() {
  const [m, setM] = useState(false);
  useEffect(() => setM(true), []);
  return m;
}
