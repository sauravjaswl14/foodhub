"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";

/** Round "plate" showing a food photo when there is one, otherwise the emoji. */
export function Plate({ emoji, image, size = 64, className = "" }: { emoji: string; image?: string | null; size?: number; className?: string }) {
  return (
    <div
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full border border-ink/15 bg-butter/70 ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.52 }}
      aria-hidden
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <span style={{ lineHeight: 1 }}>{emoji}</span>
      )}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] grid place-items-end bg-ink/50 p-0 backdrop-blur-[2px] sm:place-items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            ref={ref}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={`max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-paper p-6 shadow-lift outline-none sm:rounded-3xl ${wide ? "sm:max-w-2xl" : "sm:max-w-lg"}`}
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 34 }}
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <h2 className="text-2xl font-extrabold">{title}</h2>
              <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full border border-ink/20 hover:bg-ink/5">
                ✕
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={`inline-block h-5 w-5 animate-spin rounded-full border-2 border-ink/20 border-t-ink ${className}`}
    />
  );
}

export function Empty({ emoji, title, children }: { emoji: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="grid place-items-center gap-2 rounded-3xl border border-dashed border-ink/25 px-6 py-14 text-center">
      <div className="text-5xl" aria-hidden>
        {emoji}
      </div>
      <h3 className="text-xl font-bold">{title}</h3>
      {children && <div className="max-w-sm text-moss">{children}</div>}
    </div>
  );
}

export function Veg({ veg }: { veg: boolean }) {
  return (
    <span
      title={veg ? "Vegetarian" : "Contains meat or fish"}
      className={`inline-grid h-4 w-4 place-items-center rounded-[3px] border-[1.5px] ${veg ? "border-leaf" : "border-red-700"}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${veg ? "bg-leaf" : "bg-red-700"}`} />
    </span>
  );
}

export function Heat({ level }: { level: number }) {
  if (!level) return null;
  return (
    <span title={`Spice level ${level} of 3`} className="text-xs" aria-label={`Spice level ${level} of 3`}>
      {"🌶️".repeat(level)}
    </span>
  );
}
