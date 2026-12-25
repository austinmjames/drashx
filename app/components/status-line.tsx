import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";

/** One line about a small action, right beside it (#332). A page or section that failed uses `StatusNotice`.
 * Leave it out when the button already shows that it is working. */
export function StatusLine({ error = false, id, className = "", children }: { error?: boolean; id?: string; className?: string; children: ReactNode }) {
  return <p id={id} role={error ? "alert" : "status"} className={`flex min-w-0 items-start gap-1.5 text-[13px] leading-5 ${error ? "text-fg-primary" : "text-fg-secondary"} ${className}`}>
    {error && <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-status-error" />}
    <span className="min-w-0 wrap-anywhere">{error && <span className="sr-only">Error: </span>}{children}</span>
  </p>;
}
