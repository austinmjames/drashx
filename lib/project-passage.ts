export const PROJECT_READER_SELECTION = "drashx:reader-selection";

export type ReaderProject = { slug: string; title: string; role: string };

/** Targets the same passage when entering or switching a writing project. */
export function projectPassageHref(project: string, book: string, chapter: number, verse?: number) {
  const href = `/projects/${encodeURIComponent(project)}/commentary/${encodeURIComponent(book)}/${chapter}`;
  return verse !== undefined && Number.isSafeInteger(verse) && verse > 0 ? `${href}?v=${verse}#verse-number-${verse}` : href;
}

export function publicPassageHref(book: string, chapter: number, verse?: number) {
  return `/read/${encodeURIComponent(book)}/${chapter}${verse ? `?v=${verse}` : ""}`;
}

export function projectCreationHref({ book, chapter, verse, error }: { book?: string; chapter?: number; verse?: number; error?: string } = {}) {
  const params = new URLSearchParams();
  if (book && chapter) {
    params.set("book", book);
    params.set("chapter", String(chapter));
    if (verse) params.set("v", String(verse));
  }
  if (error) params.set("error", error);
  return `/projects/new${params.size ? `?${params}` : ""}`;
}
