import Link from "next/link";
import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import { projectPassageHref } from "@/lib/project-passage";
import { TEXT_ISSUES, type TextCheck, type TextIssueKind, type VersePlace } from "@/lib/translation-text-check";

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

/** Verses with no text or no match in the base edition, each a link to the verse. */
export function TextChecks({ check, place, whole = false }: { check: TextCheck; place: TextChecksPlace; whole?: boolean }) {
  const name = ({ chapter, label }: VersePlace) => whole ? `${chapter}:${label}` : label;
  const skipped = check.skipped.map(({ chapter, number }) => whole ? `${chapter}:${number}` : String(number));
  return <>
    {check.issues.length ? <ul className="grid min-w-0 gap-3">{check.issues.map(({ kind, places }) => {
      const { label, serious } = kinds[kind], Icon = serious ? CircleAlert : TriangleAlert, id = `text-check-${TEXT_ISSUES.indexOf(kind)}`;
      const chapters = whole && places.length > MANY ? [...places.reduce((all, { chapter }) => all.set(chapter, (all.get(chapter) ?? 0) + 1), new Map<number, number>())] : null;
      return <li key={kind} className="min-w-0">
        <p id={id} className="flex min-w-0 items-start gap-2 text-sm leading-5"><Icon aria-hidden="true" className={`mt-0.5 size-4 shrink-0 ${serious ? "text-status-error" : "text-status-warning"}`} />
          <span className="min-w-0 wrap-anywhere"><span className="sr-only">{serious ? "Error: " : "Warning: "}</span>{label} <span className="text-fg-secondary">({places.length} {places.length === 1 ? "verse" : "verses"})</span></span></p>
        <ul aria-labelledby={id} className="flex min-w-0 flex-wrap ps-4">{chapters ? chapters.map(([chapter, count]) => <li key={chapter}>
          <Link className={linkClass} href={place.chapterHref(chapter)} prefetch={false} aria-label={`${place.title} ${chapter}, ${count} ${count === 1 ? "verse" : "verses"}`}>{chapter}</Link></li>)
          : places.map(item => <li key={`${item.chapter}:${item.label}`}>
            <Link className={linkClass} href={projectPassageHref(place.slug, place.book, item.chapter, item.number)} prefetch={false} aria-label={`Go to ${place.title} ${item.chapter}:${item.label}`}>{name(item)}</Link></li>)}</ul>
        {chapters && <p className="ps-6 text-sm text-fg-secondary">Choose a chapter to see its verses.</p>}
      </li>;
    })}</ul> : <p className="flex items-start gap-2 text-sm leading-5"><CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-status-confirm" />{check.verses ? (skipped.length ? "No text issues found in the available verses." : "Every available verse has text and matches the base edition.") : "There are no verses to check."}</p>}
    {skipped.length > 0 && <p className="text-sm text-fg-secondary">Numbering {skipped.length === 1 ? "gap" : "gaps"} in the available verse records: {skipped.join(", ")}. Check the source before treating these as missing.</p>}
  </>;
}
