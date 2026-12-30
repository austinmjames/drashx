/** The address search engines and new tabs see: the clean chapter, with the verse as a fragment.
 *  Both the public reader and a project use this fragment, so it survives the move into an open project. */
export const verseHref = (slug: string, chapter: number, verse: number) => `/read/${slug}/${chapter}#verse-number-${verse}`;

/** Where an ordinary click goes: the public reader, marking the whole range, even with a project open. */
export const verseReaderHref = (slug: string, chapter: number, verse: number, end?: number) =>
  `/read/${slug}/${chapter}?v=${verse}${end && end > verse ? `-${end}` : ""}&resume=0`;

/** The verse number a fragment names, as #verse-number-3 or an exact id such as #Ps.1.3. */
export function fragmentVerse(hash: string): number | undefined {
  const found = /^#(?:verse-number-|[A-Za-z0-9]+\.\d{1,3}\.)([1-9]\d{0,2})$/.exec(hash);
  return found ? Number(found[1]) : undefined;
}
