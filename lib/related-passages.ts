import { NT_BOOKS, TANAKH_BOOKS } from "@/scripts/catalog";

/** A run of verses inside one book, in DrashX numbering. */
export type Span = { osis: string; chapter: number; verse: number; endChapter: number; endVerse: number };
export type Topic = { id: string; label: string; aliases: string[]; passages: string[] };

/** `Gen.1.1`, `Gen.1.1-3` or `Gen.1.31-2.3`. */
export function formatSpan(at: Span): string {
  const end = at.endChapter !== at.chapter ? `-${at.endChapter}.${at.endVerse}` : at.endVerse !== at.verse ? `-${at.endVerse}` : "";
  return `${at.osis}.${at.chapter}.${at.verse}${end}`;
}

export function parseSpan(text: string): Span | null {
  const read = /^([1-3]?[A-Za-z]+)\.(\d{1,3})\.(\d{1,3})(?:-(?:(\d{1,3})\.)?(\d{1,3}))?$/.exec(text);
  if (!read) return null;
  const chapter = +read[2], verse = +read[3], endChapter = +(read[4] ?? chapter), endVerse = +(read[5] ?? verse);
  if (!chapter || !verse || endChapter < chapter || (endChapter === chapter && endVerse < verse)) return null;
  return { osis: read[1], chapter, verse, endChapter, endVerse };
}

const reaches = (chapter: number, verse: number, otherChapter: number, otherVerse: number) => chapter < otherChapter || (chapter === otherChapter && verse <= otherVerse);
export function spansOverlap(a: Span, b: Span): boolean {
  return a.osis === b.osis && reaches(a.chapter, a.verse, b.endChapter, b.endVerse) && reaches(b.chapter, b.verse, a.endChapter, a.endVerse);
}

export function spanLabel(at: Span, bookName: string): string {
  const end = at.endChapter !== at.chapter ? `–${at.endChapter}:${at.endVerse}` : at.endVerse !== at.verse ? `–${at.endVerse}` : "";
  return `${bookName} ${at.chapter}:${at.verse}${end}`;
}

/** The reader highlights one chapter's verses, so a longer run opens at its first verse. */
export function spanHref(at: Span, slug: string): string {
  const end = at.endChapter === at.chapter && at.endVerse !== at.verse ? `-${at.endVerse}` : "";
  return `/read/${slug}/${at.chapter}?v=${at.verse}${end}&resume=0`;
}

export const relatedPassagesHref = (reference: string) => `/research/passages?q=${encodeURIComponent(reference)}`;
const covered = new Set([...TANAKH_BOOKS, ...NT_BOOKS].map(book => book.osis));
export const hasRelatedPassages = (osis: string) => covered.has(osis);
