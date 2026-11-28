"use client";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto grid min-h-[60vh] max-w-xl place-items-center px-4 text-center">
      <div>
        <div className="text-7xl" aria-hidden>🔥</div>
        <h1 className="mt-4 text-4xl font-extrabold">The kitchen hit a snag</h1>
        <p className="mt-3 text-moss">Something went wrong loading this page. Your cart is safe.</p>
        {error.digest && <p className="mt-1 text-xs text-moss">Reference: {error.digest}</p>}
        <button onClick={reset} className="btn-brand mt-6">Try again</button>
      </div>
    </div>
  );
}
