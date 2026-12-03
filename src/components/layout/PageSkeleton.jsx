/**
 * The loading state for a page. The summer view and the app chrome stay in place:
 * only the content becomes a material placeholder, never an opaque screen.
 */
export default function PageSkeleton() {
  const bar = "rounded-full bg-secondary motion-safe:animate-pulse";
  return (
    <div className="py-5" aria-busy="true" aria-live="polite">
      <span className="sr-only">טוען…</span>
      <div className={`h-3 w-24 ${bar}`} />
      <div className="mt-2 h-9 w-56 rounded-xl bg-secondary motion-safe:animate-pulse" />
      <div className="mt-6 space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="material rounded-2xl p-4">
            <div className={`h-4 w-1/3 ${bar}`} />
            <div className={`mt-3 h-3 w-2/3 ${bar}`} />
            <div className={`mt-2 h-3 w-1/2 ${bar}`} />
          </div>
        ))}
      </div>
    </div>
  );
}