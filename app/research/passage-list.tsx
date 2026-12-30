import { ChevronRight } from "lucide-react";
import { PublicVerseLink } from "@/app/components/public-verse-link";
import type { Span } from "@/lib/related-passages";
import { spanEnd, spanLabel } from "@/lib/related-passages";
import { passageText } from "@/lib/related-passages-server";
import { readerBookName, type ReaderNaming } from "@/lib/reader-names";

/** Passages with their opening words. One row opens the passage in the reader. */
export function PassageList({ passages, naming, label }: { passages: readonly Span[]; naming: ReaderNaming; label: string }) {
  return <ul aria-label={label} className="min-w-0 divide-y divide-border-subtle rounded-2xl bg-md-surface-container p-1">{passages.map((at, i) => {
    const text = passageText(at, 2);
    return text && <li key={i}><PublicVerseLink slug={text.slug} chapter={at.chapter} verse={at.verse} end={spanEnd(at)} className="flex min-h-12 min-w-0 items-center gap-3 rounded-xl p-3 hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="font-medium wrap-anywhere">{spanLabel(at, readerBookName(naming, text.slug, text.title))}</span>
        <span className="line-clamp-2 text-sm text-fg-secondary">{text.verses.map(verse => verse.english).join(" ")}</span>
      </span>
      <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:-scale-x-100" />
    </PublicVerseLink></li>;
  })}</ul>;
}
