"use client";

import { createContext, useContext, useEffect } from "react";
import { MotionConfig } from "motion/react";
import type { PublicTenant } from "@/lib/tenant";
import type { CurrentUser } from "@/lib/auth/session";
import { useCart } from "@/lib/client/stores";
import { Toaster } from "./toaster";
import { CartDrawer } from "./cart-drawer";
import { ConflictModal } from "./conflict-modal";

type Ctx = { tenant: PublicTenant; user: CurrentUser | null };
const AppCtx = createContext<Ctx | null>(null);

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp outside <Providers>");
  return c;
}

export function Providers({ tenant, user, children }: Ctx & { children: React.ReactNode }) {
  const bindTenant = useCart((s) => s.bindTenant);
  useEffect(() => {
    useCart.persist.rehydrate();
    bindTenant(tenant.slug);
  }, [tenant.slug, bindTenant]);

  return (
    <AppCtx.Provider value={{ tenant, user }}>
      <MotionConfig reducedMotion="user">
        {children}
        <CartDrawer />
        <ConflictModal />
        <Toaster />
      </MotionConfig>
    </AppCtx.Provider>
  );
}
