import Link from "next/link";
import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import { projectPassageHref } from "@/lib/project-passage";
import type { ReactNode } from "react";
import type { PunctuationIssue, PunctuationIssueKind } from "@/lib/translation-punctuation";
import type { TextCheck, TextIssueKind, VersePlace } from "@/lib/translation-text-check";

const kinds: Record<TextIssueKind, { label: string; serious?: true }> = {
  empty: { label: "Saved with no text", serious: true },
  missing: { label: "No translation" },
  "other-edition": { label: "Missing from your base edition, so another edition’s text shows" },
  "not-in-base": { label: "Translated, but the base edition has no such verse" },
};
/** Past this many verses a whole book lists its chapters instead. */
const MANY = 40;
export type TextChecksPlace = { slug: string; book: string; title: string; /** The checks page of one chapter. */ chapterHref: (chapter: number) => string };
const linkClass = "relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-2.5 text-sm font-medium tabular-nums text-fg-primary before:absolute before:inset-x-0.5 before:inset-y-1.5 before:-z-10 before:rounded-full before:bg-fg-primary/5 isolate hover:before:bg-fg-primary/10 focus-visible:outline-2 focus-visible:outline-focus-ring";

type Issue = { id: string; label: string; serious?: boolean; places: VersePlace[] };
/** What was found, and a link to every verse it was found in. */
export function IssueList({ issues, place, whole = false }: { issues: Issue[]; place: TextChecksPlace; whole?: boolean }) {
  const name = ({ chapter, label }: VersePlace) => whole ? `${chapter}:${label}` : label;
  return <ul className="grid min-w-0 gap-3">{issues.map(({ id: key, label, serious, places }) => {
      const Icon = serious ? CircleAlert : TriangleAlert, id = `check-${key}`;
      const chapters = whole && places.length > MANY ? [...places.reduce((all, { chapter }) => all.set(chapter, (all.get(chapter) ?? 0) + 1), new Map<number, number>())] : null;
      return <li key={key} className="min-w-0">
        <p id={id} className="flex min-w-0 items-start gap-2 text-sm leading-5"><Icon aria-hidden="true" className={`mt-0.5 size-4 shrink-0 ${serious ? "text-status-error" : "text-status-warning"}`} />
          <span className="min-w-0 wrap-anywhere"><span className="sr-only">{serious ? "Error: " : "Warning: "}</span>{label} <span className="text-fg-secondary">({places.length} {places.length === 1 ? "verse" : "verses"})</span></span></p>
        <ul aria-labelledby={id} className="flex min-w-0 flex-wrap ps-4">{chapters ? chapters.map(([chapter, count]) => <li key={chapter}>
          <Link className={linkClass} href={place.chapterHref(chapter)} prefetch={false} aria-label={`${place.title} ${chapter}, ${count} ${count === 1 ? "verse" : "verses"}`}>{chapter}</Link></li>)
          : places.map(item => <li key={`${item.chapter}:${item.label}`}>
            <Link className={linkClass} href={projectPassageHref(place.slug, place.book, item.chapter, item.number)} prefetch={false} aria-label={`Go to ${place.title} ${item.chapter}:${item.label}`}>{name(item)}</Link></li>)}</ul>
        {chapters && <p className="ps-6 text-sm text-fg-secondary">Choose a chapter to see its verses.</p>}
      </li>;
    })}</ul>;
}
/** A few verses named after a finding. Without an address, as for a book no longer in the project, the name stays as text. */
export function VerseLinks({ label, refs, max = 12 }: { label: string; refs: { name: string; href: string | null; label: string }[]; max?: number }) {
  return <ul aria-label={label} className="flex min-w-0 flex-wrap items-center">{refs.slice(0, max).map(ref => <li key={ref.name}>{ref.href ? <Link className={linkClass} href={ref.href} prefetch={false} aria-label={`Go to ${ref.label}`}>{ref.name}</Link> : <span className="px-2.5 text-sm">{ref.name}</span>}</li>)}
    {refs.length > max && <li className="px-2.5 text-sm text-fg-secondary">and {refs.length - max} more</li>}</ul>;
}
export const AllClear = ({ children }: { children: ReactNode }) => <p className="flex items-start gap-2 text-sm leading-5"><CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-status-confirm" />{children}</p>;

/** Verses with no text or no match in the base edition, each a link to the verse. */
export function TextChecks({ check, place, whole = false }: { check: TextCheck; place: TextChecksPlace; whole?: boolean }) {
  const skipped = check.skipped.map(({ chapter, number }) => whole ? `${chapter}:${number}` : String(number));
  return <>
    {check.issues.length ? <IssueList issues={check.issues.map(({ kind, places }) => ({ id: `text-${kind}`, ...kinds[kind], places }))} place={place} whole={whole} /> : <AllClear>{check.verses ? (skipped.length ? "No text issues found in the available verses." : "Every available verse has text and matches the base edition.") : "There are no verses to check."}</AllClear>}
    {skipped.length > 0 && <p className="text-sm text-fg-secondary">Numbering {skipped.length === 1 ? "gap" : "gaps"} in the available verse records: {skipped.join(", ")}. Check the source before treating these as missing.</p>}
  </>;
}

const marks: Record<PunctuationIssueKind, string> = {
  spacing: "Extra space",
  "before-mark": "Space before punctuation",
  "after-mark": "No space after punctuation",
  "repeated-mark": "Punctuation mark repeated",
  "repeated-word": "Word repeated",
  bracket: "Bracket not opened or closed",
  quotes: "Quotation marks differ from the rest of the chapter",
};
/** Spacing and punctuation slips in the project's own wording. */
export function PunctuationChecks({ issues, edited, place, whole = false }: { issues: PunctuationIssue[]; /** Verses with the project's own wording. */ edited: number; place: TextChecksPlace; whole?: boolean }) {
  if (issues.length) return <IssueList issues={issues.map(({ kind, places }) => ({ id: `marks-${kind}`, label: marks[kind], places }))} place={place} whole={whole} />;
  return edited ? <AllClear>No spacing or punctuation issues found.</AllClear> : <p className="text-sm text-fg-secondary">Only verses you have edited are checked.</p>;
}
