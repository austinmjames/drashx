import { CircleCheck, Inbox } from "lucide-react";
import type { ReactNode } from "react";

/** Compact neutral state for empty queues and unavailable project selection.
 * Errors use StatusNotice instead so a failure is never mistaken for an empty queue. */
export function ReviewStateCard({ children, caughtUp = false }: { children: ReactNode; caughtUp?: boolean }) {
  const Icon = caughtUp ? CircleCheck : Inbox;
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-border-subtle bg-surface px-4 py-3 text-sm text-fg-secondary">
      <Icon aria-hidden="true" className={`size-5 shrink-0 ${caughtUp ? "text-fg-primary" : "text-fg-secondary"}`} />
      <div className="min-w-0 wrap-anywhere">{children}</div>
    </div>
  );
}
