import type { Metadata } from "next";
import { requirePageUser } from "@/lib/auth/session";
import { getTenant } from "@/lib/tenant";
import { DashboardApp } from "@/components/dashboard/dashboard-app";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requirePageUser(["ADMIN", "OWNER"]);
  const tenant = await getTenant();
  const role = user.role === "OWNER" ? "OWNER" : "ADMIN"; // platform admins act as ADMIN inside a tenant

  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
      <div className="mb-6">
        <h1 className="text-4xl font-extrabold sm:text-5xl">{role === "ADMIN" ? `${tenant.name} admin` : "Your restaurants"}</h1>
        <p className="mt-1 text-moss">Signed in as {user.name}</p>
      </div>
      <DashboardApp role={role} meId={user.id} />
    </div>
  );
}
