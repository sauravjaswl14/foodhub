"use client";

import { useCart, toast } from "@/lib/client/stores";
import { Modal } from "./ui";

/** Shown when the customer adds food from a second restaurant (an order can only come from one kitchen). */
export function ConflictModal() {
  const { pending, setPending, lines, replaceWith } = useCart();
  const current = lines[0]?.restaurantName;
  return (
    <Modal open={!!pending} onClose={() => setPending(null)} title="Start a new cart?">
      <p className="text-moss">
        Your cart has food from <strong className="text-ink">{current}</strong>. One order can come from one restaurant, so adding{" "}
        <strong className="text-ink">{pending?.name}</strong> from <strong className="text-ink">{pending?.restaurantName}</strong> will clear it.
      </p>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button className="btn-ghost" onClick={() => setPending(null)}>
          Keep current cart
        </button>
        <button
          className="btn-brand"
          onClick={() => {
            if (pending) {
              replaceWith(pending);
              toast.ok(`Added ${pending.name}`);
            }
            setPending(null);
          }}
        >
          Clear and add
        </button>
      </div>
    </Modal>
  );
}
