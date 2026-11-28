import type { Metadata } from "next";
import { requirePageUser } from "@/lib/auth/session";
import { RiderConsole } from "@/components/rider/rider-console";

export const metadata: Metadata = { title: "Rider console" };

export default async function RiderPage() {
  const user = await requirePageUser(["RIDER"]);
  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
      <h1 className="text-4xl font-extrabold sm:text-5xl">Hi {user.name.split(" ")[0]}, ready to ride?</h1>
      <p className="mb-8 mt-1 text-moss">Pick up ready orders and keep customers updated on the map.</p>
      <RiderConsole />
    </div>
  );
}
