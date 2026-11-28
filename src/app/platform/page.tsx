import type { Metadata } from "next";
import { requirePageUser } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { PlatformConsole } from "@/components/platform/platform-console";

export const metadata: Metadata = { title: "Platform" };

export default async function PlatformPage() {
  await requirePageUser(["SUPER_ADMIN"]);
  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
      <h1 className="text-4xl font-extrabold sm:text-5xl">Tenants</h1>
      <div className="mt-2">
        <PlatformConsole rootDomain={env.rootDomain} />
      </div>
    </div>
  );
}
