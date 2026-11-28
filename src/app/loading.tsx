export default function Loading() {
  return (
    <div className="grid min-h-[50vh] place-items-center" role="status" aria-label="Loading">
      <div className="text-5xl motion-safe:animate-bounce" aria-hidden>🍳</div>
    </div>
  );
}
