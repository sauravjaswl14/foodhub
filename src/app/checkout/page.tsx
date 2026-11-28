import type { Metadata } from "next";
import { requirePageUser } from "@/lib/auth/session";
import { CheckoutForm } from "@/components/checkout-form";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const user = await requirePageUser(); // ordering needs an account – guests are sent to /login?next=/checkout
  return (
    <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6">
      <h1 className="mb-8 text-5xl font-extrabold">Checkout</h1>
      <CheckoutForm defaultPhone={user.phone} />
    </div>
  );
}
