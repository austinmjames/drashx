export type ReaderProject = { slug: string; title: string };

/** Targets the same passage when entering or switching a writing project. */
export function projectPassageHref(project: string, book: string, chapter: number, verse?: number) {
  const href = `/projects/${encodeURIComponent(project)}/commentary/${encodeURIComponent(book)}/${chapter}`;
  return verse !== undefined && Number.isSafeInteger(verse) && verse > 0 ? `${href}?v=${verse}#verse-number-${verse}` : href;
}

export function publicPassageHref(book: string, chapter: number, verse?: number) {
  return `/read/${encodeURIComponent(book)}/${chapter}${verse ? `?v=${verse}` : ""}`;
}
