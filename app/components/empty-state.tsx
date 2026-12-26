import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** The one quiet panel for a page or list with nothing in it.
 * A failed load uses StatusNotice, so an error never looks like an empty list. */
export function EmptyState({ children, icon: Icon }: { children: ReactNode; icon?: LucideIcon }) {
  return <div className="flex min-w-0 items-center gap-3 rounded-2xl bg-md-surface-container p-4 text-sm text-fg-secondary">
    {Icon && <Icon aria-hidden="true" className="size-5 shrink-0" />}
    <div className="min-w-0 wrap-anywhere">{children}</div>
  </div>;
}
