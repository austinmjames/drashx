import type { ReactNode } from "react";
import { familySourceLabel, type FamilySource } from "@/lib/family-tree";

/** Quiet line drawings: a Star of David, a cross, a crescent and a temple spire. */
const marks: Record<FamilySource, ReactNode> = {
  tanakh: <><path d="M12 3 19.8 16.5H4.2Z" /><path d="M12 21 4.2 7.5h15.6Z" /></>,
  nt: <path d="M12 3v18M7 8.5h10" />,
  quran: <path d="M17.5 17.6A8 8 0 1 1 17.5 6.4 6.4 6.4 0 1 0 17.5 17.6Z" />,
  "book-of-mormon": <path d="M12 2.5v5M12 7.5 8.5 14v7h7v-7ZM4.5 21v-5h4M19.5 21v-5h-4M3 21h18" />,
};
export function SourceMark({ source, className = "size-4" }: { source: FamilySource; className?: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>{marks[source]}</svg>;
}
/** Which texts name this person. */
export function SourceBadges({ sources }: { sources: readonly FamilySource[] }) {
  const words = `Named in the ${sources.map(source => familySourceLabel.get(source)).join(", ")}`;
  return sources.length ? <span title={words} className="inline-flex items-center gap-1 text-fg-secondary">{sources.map(source => <SourceMark key={source} source={source} className="size-3.5" />)}<span className="sr-only">{words}</span></span> : null;
}
