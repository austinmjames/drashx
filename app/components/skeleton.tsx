/**
 * Layout placeholder. The box occupies space immediately and appears after
 * 150ms, so a fast response does not flash. Shimmer is off when the user
 * prefers reduced motion.
 */
export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div className={`skeleton-slot rounded-md ${className}`} aria-hidden>
      <span className="skeleton-bar" />
    </div>
  );
}
