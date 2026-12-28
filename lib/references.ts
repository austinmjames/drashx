import { readerHebrewAlias } from "@/lib/reader-names";
import { BOOK_ALIAS_NAMES } from "@/data/book-aliases";
import { ALL_BOOKS, type BookSpec } from "@/scripts/catalog";
import { parseQuranLookup, quranSurahsByOsis } from "./quran-reference";

export type ParsedReference = {
  osis: string;
  slug: string;
  title: string;
  chapter: number | null;
  verseStart: number | null;
  verseEnd: number | null;
};

const HEBREW_VALUES: Record<string, number> = {
  א: 1, ב: 2, ג: 3, ד: 4, ה: 5, ו: 6, ז: 7, ח: 8, ט: 9,
  י: 10, כ: 20, ל: 30, מ: 40, נ: 50, ס: 60, ע: 70, פ: 80, צ: 90,
  ק: 100, ר: 200, ש: 300, ת: 400,
};

const booksByOsis = new Map(ALL_BOOKS.map((book) => [book.osis, book]));

/** Case folded, punctuation removed, niqqud and Greek accents stripped. */
export function normalizeBookAlias(input: string): string {
  return foldVisible(input).replace(/[^\p{L}\p{N}]+/gu, "");
}

function foldVisible(input: string): string {
  return input
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/ς/g, "σ")
    .replace(/ך/g, "כ")
    .replace(/ם/g, "מ")
    .replace(/ן/g, "נ")
    .replace(/ף/g, "פ")
    .replace(/ץ/g, "צ")
    .replace(/['’ʼʻʹ′`´׳״"]/g, "")
    .replace(/[–—]/g, "-")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

type AliasRow = { osis: string; alias: string; normalized: string };

function buildAliases(): AliasRow[] {
  const rows: AliasRow[] = [];
  const owner = new Map<string, string>();

  const add = (osis: string, alias: string) => {
    const normalized = normalizeBookAlias(alias);
    if (!normalized) return;
    const previous = owner.get(normalized);
    if (previous && previous !== osis) {
      throw new Error(`Book alias "${alias}" (${normalized}) is ${previous} and ${osis}`);
    }
    if (previous === osis) return;
    if (!booksByOsis.has(osis)) throw new Error(`Unknown alias book ${osis}`);
    owner.set(normalized, osis);
    rows.push({ osis, alias, normalized });
  };

  for (const book of ALL_BOOKS) {
    add(book.osis, book.title);
    add(book.osis, book.osis);
    add(book.osis, book.slug);
    if (readerHebrewAlias[book.slug]) add(book.osis, readerHebrewAlias[book.slug]);
    for (const alias of BOOK_ALIAS_NAMES[book.osis] ?? []) add(book.osis, alias);
  }
  for (const osis of Object.keys(BOOK_ALIAS_NAMES)) {
    if (!booksByOsis.has(osis)) throw new Error(`Alias list names unknown book ${osis}`);
  }
  return rows;
}

const ALIASES = buildAliases();
const aliasIndex = new Map(ALIASES.map((row) => [row.normalized, row.osis]));

export function aliasRecords(): AliasRow[] {
  return ALIASES;
}

export function parseHebrewNumber(input: string): number | null {
  const letters = normalizeBookAlias(input);
  if (!letters || ![...letters].every((letter) => HEBREW_VALUES[letter])) return null;
  if (letters === "יה" || letters === "יו") return null;
  const total = [...letters].reduce((sum, letter) => sum + HEBREW_VALUES[letter], 0);
  if (total < 1 || total > 200) return null;
  return total;
}

function bookFromName(name: string): BookSpec | null {
  const osis = aliasIndex.get(normalizeBookAlias(name));
  return osis ? booksByOsis.get(osis) ?? null : null;
}

function parsed(
  book: BookSpec,
  chapter: number | null,
  verseStart: number | null,
  verseEnd: number | null,
): ParsedReference | null {
  const surah=quranSurahsByOsis.get(book.osis);
  if(surah){
    if(chapter!=null&&chapter!==surah.number)return null;
    if(verseStart!=null&&(verseStart<1||verseStart>surah.ayahs||(verseEnd!=null&&(verseEnd<verseStart||verseEnd>surah.ayahs))))return null;
    chapter=surah.number;
  }
  if (chapter != null && (!Number.isInteger(chapter) || chapter < 1 || chapter > 200)) return null;
  if (verseStart != null && (!Number.isInteger(verseStart) || verseStart < 1 || verseStart > 300)) {
    return null;
  }
  let end = verseEnd;
  if (verseStart != null && end != null && end < verseStart) end = verseStart;
  if (end != null && (!Number.isInteger(end) || end < 1 || end > 300)) return null;
  return {
    osis: book.osis,
    slug: book.slug,
    title: book.title,
    chapter,
    verseStart,
    verseEnd: verseStart == null ? null : end ?? verseStart,
  };
}

const ARABIC_RANGE = /^(.*?)\s+(\d+)\s*:\s*(\d+)(?:\s*-\s*(\d+))?$/;
const HEBREW_RANGE = /^(.*?)\s+([א-ת]{1,5})\s*:\s*([א-ת]{1,5})(?:\s*-\s*([א-ת]{1,5}))?$/;
const ARABIC_CHAPTER = /^(.*?)\s+(\d+)$/;
const HEBREW_CHAPTER = /^(.*?)\s+([א-ת]{1,5})$/;

export function parseReference(input: string): ParsedReference | null {
  const folded = foldVisible(input);
  if (!folded) return null;

  const arabicRange = ARABIC_RANGE.exec(folded);
  if (arabicRange) {
    const book = bookFromName(arabicRange[1]);
    if (book) {
      return parsed(book, Number(arabicRange[2]), Number(arabicRange[3]), arabicRange[4] ? Number(arabicRange[4]) : null);
    }
  }

  const hebrewRange = HEBREW_RANGE.exec(folded);
  if (hebrewRange) {
    const book = bookFromName(hebrewRange[1]);
    const chapter = parseHebrewNumber(hebrewRange[2]);
    const start = parseHebrewNumber(hebrewRange[3]);
    const end = hebrewRange[4] ? parseHebrewNumber(hebrewRange[4]) : null;
    if (book && chapter && start && (hebrewRange[4] == null || end)) {
      return parsed(book, chapter, start, end);
    }
  }

  const whole = bookFromName(folded);
  if (whole) return parsed(whole, null, null, null);

  const arabicChapter = ARABIC_CHAPTER.exec(folded);
  if (arabicChapter) {
    const book = bookFromName(arabicChapter[1]);
    if (book) {
      const reference=parsed(book, Number(arabicChapter[2]), null, null);
      if(reference)return reference;
    }
  }

  const hebrewChapter = HEBREW_CHAPTER.exec(folded);
  if (hebrewChapter) {
    const book = bookFromName(hebrewChapter[1]);
    const chapter = parseHebrewNumber(hebrewChapter[2]);
    if (book && chapter) return parsed(book, chapter, null, null);
  }

  // After existing exact aliases, resolve Quran-specific names and scoped addresses.
  const quran=parseQuranLookup(input);
  return quran?parsed(quran.surah,quran.surah.number,quran.verseStart,quran.verseEnd):null;
}

export function referenceLabel(ref: ParsedReference): string {
  if (ref.chapter == null) return ref.title;
  if (ref.verseStart == null) return `${ref.title} ${ref.chapter}`;
  const end = ref.verseEnd && ref.verseEnd !== ref.verseStart ? `-${ref.verseEnd}` : "";
  return `${ref.title} ${ref.chapter}:${ref.verseStart}${end}`;
}

export function referenceHref(ref: ParsedReference): string {
  const chapter = ref.chapter ?? 1;
  if (ref.verseStart == null) return `/read/${ref.slug}/${chapter}`;
  const verse =
    ref.verseEnd && ref.verseEnd !== ref.verseStart
      ? `${ref.verseStart}-${ref.verseEnd}`
      : String(ref.verseStart);
  return `/read/${ref.slug}/${chapter}?v=${verse}`;
}

function booksMatching(needle: string): BookSpec[] {
  if (needle.length < 2) return [];
  const scored = new Map<string, number>();
  for (const row of ALIASES) {
    const score = row.normalized === needle ? 0 : row.normalized.startsWith(needle) ? 1 : row.normalized.includes(needle) ? 2 : -1;
    if (score < 0) continue;
    const previous = scored.get(row.osis);
    if (previous == null || score < previous) scored.set(row.osis, score);
  }
  return [...scored.entries()]
    .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))
    .map(([osis]) => booksByOsis.get(osis))
    .filter((book): book is BookSpec => book != null);
}

/** Exact parse first. Otherwise books whose names contain the query. */
export function searchReferences(input: string, limit = 8): ParsedReference[] {
  const exact = parseReference(input);
  if (exact) return [exact];
  const needle = normalizeBookAlias(input);
  return booksMatching(needle)
    .slice(0, limit)
    .map((book) => parsed(book, null, null, null))
    .filter((item): item is ParsedReference => item != null);
}
