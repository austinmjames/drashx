import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

/** The one summary row for a native `<details>`: a label, a chevron that turns when open, and a 44px target.
 * Put it first inside `<details>`; no group class is needed. */
export function DisclosureSummary({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <summary className={`flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden ${className}`}>
    <span className="min-w-0 flex-1 wrap-anywhere">{children}</span>
    <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-fg-secondary motion-safe:transition-transform [details[open]>summary>&]:rotate-180" />
  </summary>;
}
