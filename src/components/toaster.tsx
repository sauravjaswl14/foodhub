"use client";

import { AnimatePresence, motion } from "motion/react";
import { useToasts } from "@/lib/client/stores";

export function Toaster() {
  const { items, dismiss } = useToasts();
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4"
    >
      <AnimatePresence>
        {items.map((t) => (
          <motion.button
            key={t.id}
            layout
            initial={{ y: 24, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 12, opacity: 0, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            onClick={() => dismiss(t.id)}
            className={`pointer-events-auto max-w-md rounded-full px-5 py-3 text-left text-sm font-semibold shadow-lift ${
              t.kind === "error" ? "bg-red-600 text-white" : t.kind === "info" ? "bg-butter text-ink" : "bg-ink text-paper"
            }`}
          >
            {t.message}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}
