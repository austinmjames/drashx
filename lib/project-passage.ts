import { canonicalChapterForBook } from "@/data/scripture-collections";
import type { ProjectBadgeStyle } from "./project-badge";
import type { VerseNumbering } from "./verse-numbering";

export const READER_VISIBLE_REFERENCE = "drashx:visible-reference";
export const PROJECT_READER_SELECTION = "drashx:reader-selection";

export type ReaderProject = { slug: string; title: string; role: string; numbering?: VerseNumbering; badge?: ProjectBadgeStyle; reviewAttention?: number;sectionStartHref?:string;canTranslate?:boolean };

/** Targets the same passage when entering or switching a writing project. */
export function projectPassageHref(project: string, book: string, chapter: number, verse?: number, end?: number) {
  const href = `/projects/${encodeURIComponent(project)}/commentary/${encodeURIComponent(book)}/${canonicalChapterForBook(book,chapter)}`;
  if (verse === undefined || !Number.isSafeInteger(verse) || verse < 1) return href;
  const range = end !== undefined && Number.isSafeInteger(end) && end > verse ? `${verse}-${end}` : verse;
  return `${href}?v=${range}#verse-number-${verse}`;
}

export function publicPassageHref(book: string, chapter: number, verse?: number) {
  return `/read/${encodeURIComponent(book)}/${canonicalChapterForBook(book,chapter)}${verse ? `?v=${verse}` : ""}`;
}

export function projectCreationHref({ book, chapter, verse, error, flash }: { book?: string; chapter?: number; verse?: number; error?: string; flash?: boolean } = {}) {
  const params = new URLSearchParams();
  if (book && chapter) {
    params.set("book", book);
    params.set("chapter", String(canonicalChapterForBook(book,chapter)));
    if (verse) params.set("v", String(verse));
  }
  if (error) params.set("error", error);
  if (flash) params.set("saveFailed", "1");
  return `/projects/new${params.size ? `?${params}` : ""}`;
}
