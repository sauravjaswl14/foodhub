import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTenant } from "@/lib/tenant";
import { getCurrentUser, homeFor, safeNext } from "@/lib/auth/session";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [{ next }, tenant, user] = await Promise.all([searchParams, getTenant(), getCurrentUser()]);
  if (user) redirect(safeNext(next, homeFor(user.role)));

  // shortcut chips are only offered for the seeded demo tenants
  const demo =
    tenant.slug === "foodhub"
      ? [
          { label: "Customer", email: "customer@foodhub.dev" },
          { label: "Owner", email: "owner@foodhub.dev" },
          { label: "Rider", email: "rider@foodhub.dev" },
          { label: "Admin", email: "admin@foodhub.dev" },
          { label: "Platform", email: "super@foodhub.dev" },
        ]
      : tenant.slug === "kathmandu"
        ? [
            { label: "Customer", email: "customer@kathmandu.dev" },
            { label: "Owner", email: "owner@kathmandu.dev" },
            { label: "Rider", email: "rider@kathmandu.dev" },
            { label: "Admin", email: "admin@kathmandu.dev" },
          ]
        : [];

  return <AuthForm mode="login" next={next ? safeNext(next, "") || null : null} tenantName={tenant.name} demo={process.env.NODE_ENV === "production" ? [] : demo} />;
}
