import { publicBooks, publicReferenceVerse } from "@/lib/scripture";

export type VerseOfTheDay = {
  date: string;
  bookSlug: string;
  bookTitle: string;
  chapter: number;
  verse: number;
  original: string;
  translation: string;
  direction: "rtl" | "ltr";
  languageCode: string;
  href: string;
};

function dayNumber(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

/** Same UTC date always selects the same committed public verse. */
export function verseOfTheDay(date = new Date().toISOString().slice(0, 10)): VerseOfTheDay | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const pool = publicBooks().flatMap((book) => book.chapters.flatMap((chapter) => {
    const verses = [];
    for (let verse = 1; verse <= 200; verse += 1) {
      const row = publicReferenceVerse(book, chapter, verse);
      if (!row) {
        if (verse > 1) break;
        continue;
      }
      verses.push({ book, chapter, verse, row });
    }
    return verses;
  }));
  if (!pool.length) return null;
  const choice = pool[dayNumber(date) % pool.length];
  return {
    date,
    bookSlug: choice.book.slug,
    bookTitle: choice.book.title,
    chapter: choice.chapter,
    verse: choice.verse,
    original: choice.row.original,
    translation: choice.row.translation,
    direction: choice.book.direction,
    languageCode: choice.book.languageCode,
    href: `/read/${choice.book.slug}/${choice.chapter}?v=${choice.verse}`,
  };
}
