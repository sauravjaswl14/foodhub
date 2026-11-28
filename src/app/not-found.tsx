import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto grid min-h-[60vh] max-w-xl place-items-center px-4 text-center">
      <div>
        <div className="text-7xl" aria-hidden>🍽️</div>
        <h1 className="mt-4 text-5xl font-extrabold">That plate is empty</h1>
        <p className="mt-3 text-lg text-moss">We couldn&apos;t find that page, order or marketplace.</p>
        <Link href="/" className="btn-brand mt-6">Back to the menu</Link>
      </div>
    </div>
  );
}
