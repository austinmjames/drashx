import { projectPassageHref, publicPassageHref } from "./project-passage";

/** Browser-local, account-scoped reading location; never use this value to authorize a project. */
export type ReaderPosition = { project?: string; book: string; chapter: number; verse?: number };
export const readerPositionAge = 60 * 60 * 24 * 180;

export function serializeReaderPosition({ project, book, chapter, verse }: ReaderPosition) {
  return [project ?? "", book, chapter, verse ?? ""].join("~");
}

export function parseReaderPosition(raw: string): ReaderPosition | null {
  const m = /^([a-z0-9-]{0,64})~([a-z0-9-]{1,64})~([1-9]\d{0,3})~([1-9]\d{0,3})?$/.exec(raw);
  return m ? { project: m[1] || undefined, book: m[2], chapter: Number(m[3]), verse: m[4] ? Number(m[4]) : undefined } : null;
}

export function readerPositionAnchor(book: string, chapter: number, verse: number) {
  return `reading-${book}-${chapter}-${verse}`;
}

/** A resume scrolls without selecting a verse or opening its commentary. */
export function readerPositionHref({ project, book, chapter, verse }: ReaderPosition) {
  const path = project ? projectPassageHref(project, book, chapter) : publicPassageHref(book, chapter);
  return `${path}?resume=${verse ?? 0}${verse ? `#${readerPositionAnchor(book, chapter, verse)}` : ""}`;
}

export function parseResumeVerse(raw: unknown): number | undefined {
  return typeof raw === "string" && /^[1-9]\d{0,3}$/.test(raw) ? Number(raw) : undefined;
}
