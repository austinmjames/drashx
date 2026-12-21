import Link from "next/link";
import { GuardedWorkspaceLink } from "./guarded-workspace-link";
import { ChevronLeft } from "lucide-react";

export const pageBackControlClass = "inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-secondary hover:bg-md-surface-high hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";
export const pageBackTitleRowClass = "-ms-2 flex min-w-0 items-center gap-1";
export const pageTitleRowClass = "flex min-w-0 flex-wrap items-center gap-2";

export function PageBackChevron() {
  return <ChevronLeft aria-hidden="true" strokeWidth={1.75} className="size-4 rtl:rotate-180" />;
}

export function PageBackLink({ href, label, className = "", guarded = false }: { href: string; label: string; className?: string; guarded?:boolean }) {
  const Control=guarded?GuardedWorkspaceLink:Link;
  return <Control href={href} className={`${pageBackControlClass} ${className}`} aria-label={label} title={label}>
    <PageBackChevron />
  </Control>;
}
