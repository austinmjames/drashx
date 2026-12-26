import { LIBRARY_ROOTS, type LibraryCategory } from "@/data/library-catalog";
import { bookRef } from "./library";
import { projectPassageHref } from "./project-passage";
import { hebrewBibleName, readerBookName, type ReaderNaming } from "./reader-names";
import { chapterDestination, type ChapterIndex } from "./reader-navigation";
import { normalizeBookAlias } from "./references";
import type { SearchHit } from "./site-search";

// Other names people type. A collection's own name always works. These enhance search only; they are not references.
const names: Record<string, readonly string[]> = {
  tanakh: ["Tanach", "Tenach", "Hebrew Bible", "Hebrew Scriptures", "Old Testament", "OT", "Bible", "Holy Bible", "Mikra", "תנ״ך", "מקרא"],
  torah: ["Pentateuch", "Chumash", "Humash", "Five Books of Moses", "Books of Moses", "Law of Moses", "תורה", "חומש"],
  neviim: ["Prophets", "Nebiim", "נביאים"],
  ketuvim: ["Writings", "Kethuvim", "Ketubim", "כתובים"],
  "new-testament": ["NT", "Greek New Testament", "Brit Chadashah", "Brit Hadashah", "Καινή Διαθήκη"],
  gospels: ["Gospel"],
  epistles: ["Epistle", "Letters"],
  quran: ["Koran", "Qur’an", "Al-Qur’an", "Quraan", "القرآن", "ٱلقرآن", "قرآن"],
  "book-of-mormon": ["BoM"],
  "doctrine-and-covenants": ["Doctrine & Covenants", "D&C"],
  "pearl-of-great-price": ["PGP"],
  "pirkei-avot": ["Pirke Avot", "Pirkei Avos", "Ethics of the Fathers", "Ethics of Our Fathers", "פרקי אבות"],
};
const booksIn = (row: LibraryCategory): readonly string[] => [...row.books, ...row.children.flatMap(booksIn)];
// A part with one book, such as Acts, is already found by that book's name.
const rows = LIBRARY_ROOTS.flatMap(root => [root, ...root.children.filter(child => booksIn(child).length > 1)])
  .map(row => ({ slug: row.slug, name: row.name, books: booksIn(row), keys: [row.name, ...(names[row.slug] ?? [])].map(normalizeBookAlias) }));

/** A collection's first readable chapter, for its full name (`exact`) or the start of one (`suggested`). Only loaded texts. */
export function findCollections(raw: string, chapters: ChapterIndex, naming: ReaderNaming, project?: string): { exact: SearchHit[]; suggested: SearchHit[] } {
  const key = normalizeBookAlias(raw.trim().replace(/^the\s+/i, ""));
  const found = (matches: (name: string) => boolean) => rows.filter(row => row.keys.some(matches)).flatMap((row): SearchHit[] => {
    const slug = row.books.find(book => chapters[book]?.length), book = slug && bookRef(slug), chapter = slug && chapters[slug]?.[0];
    if (!book || !chapter) return [];
    return [{ kind: "verse", title: row.slug === "tanakh" ? hebrewBibleName(naming) : row.name, detail: `${readerBookName(naming, book.slug, book.title)} ${chapter}`,
      href: project ? projectPassageHref(project, book.slug, chapter) : chapterDestination(undefined, book.slug, chapter) }];
  });
  if (!key) return { exact: [], suggested: [] };
  const exact = found(name => name === key);
  return { exact, suggested: exact.length || key.length < 3 ? [] : found(name => name.startsWith(key)) };
}
