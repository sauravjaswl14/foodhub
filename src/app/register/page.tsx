import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTenant } from "@/lib/tenant";
import { getCurrentUser, homeFor, safeNext } from "@/lib/auth/session";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Create account" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [{ next }, tenant, user] = await Promise.all([searchParams, getTenant(), getCurrentUser()]);
  if (user) redirect(safeNext(next, homeFor(user.role)));
  return <AuthForm mode="register" next={next ? safeNext(next, "") || null : null} tenantName={tenant.name} demo={[]} />;
}
