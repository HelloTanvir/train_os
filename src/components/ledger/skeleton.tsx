/**
 * A loading placeholder shaped like the thing it is standing in for.
 *
 * Sized to the real content rather than shown as a spinner, so the page does not jump when
 * the data lands. The pulse is disabled under prefers-reduced-motion by the global rule in
 * globals.css.
 */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`bg-raise animate-pulse rounded-[10px] ${className}`} aria-hidden />
}

export function CardSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="bg-surface border-line mb-3 rounded-[10px] border p-4">
      <Skeleton className="mb-3 h-2.5 w-24" />
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton key={index} className="mb-2 h-3.5" />
      ))}
    </div>
  )
}

/** The one thing every loading screen needs and screen readers do not get from a shimmer. */
export function LoadingAnnouncement({ label }: { label: string }) {
  return (
    <p role="status" aria-live="polite" className="sr-only">
      {label}
    </p>
  )
}
