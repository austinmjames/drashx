import "server-only";
import { chapterStudies } from "@/data/chapter-studies";
import { relatedPassages } from "@/lib/related-passages-server";
import { hasRelatedPassages } from "@/lib/related-passages";
import { researchLinksFor } from "@/lib/indexable-research";
import { findCatalogBook, publicBooks, publicReferenceVerse } from "@/lib/scripture";

export type RelatedVerse = { slug: string; title: string; chapter: number; verse: number };
const MOST = 4;
const verseLink = (slug: string, chapter: number, verse: number): RelatedVerse[] => {
  const book = findCatalogBook(slug), found = book && publicReferenceVerse(book, chapter, verse);
  return found ? [{ slug, title: book.title, chapter, verse }] : [];
};

/** Study notes, if someone has written them, and up to four verses elsewhere that readers connect with this chapter.
 *  A Hebrew Bible chapter links only within the Hebrew Bible. A chapter with neither gets nothing. */
export function chapterStudy(slug: string, chapter: number) {
  const study = chapterStudies[`${slug}/${chapter}`], book = findCatalogBook(slug);
  if (!book) return null;
  const curated = !!study?.related?.length;
  let related = (study?.related ?? []).flatMap(at => verseLink(at.book, at.chapter, at.verse));
  if (!related.length && hasRelatedPassages(book.osis)) {
    const found = relatedPassages({ osis: book.osis, chapter, verse: 1, endChapter: chapter, endVerse: 176 }, book.work === "tanakh" ? "tanakh" : "all");
    const seen = new Set([`${slug}/${chapter}`]);
    related = [...found.quotations, ...found.references].flatMap(at => {
      const other = publicBooks().find(item => item.osis === at.osis), key = `${other?.slug}/${at.chapter}`;
      if (!other || seen.has(key)) return [];
      seen.add(key);
      return verseLink(other.slug, at.chapter, at.verse);
    }).slice(0, MOST);
  }
  const research = researchLinksFor(`${slug}/${chapter}`);
  return study || related.length || research.length ? { study, related, curated, research } : null;
}
