import { readFileSync } from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { PARASHOT } from "@/data/parashot";
import type { PickerDivision, ReaderChapter, ReaderVerse } from "@/lib/reader-types";
import { supabaseEnv } from "@/lib/supabase/env";
import { libraryPickerGroups, neighborBookSlug } from "@/lib/library";
import { READER_DIVISIONS } from "@/scripts/catalog";
import type { BookFile, CatalogBook, TextCatalog } from "@/scripts/text-types";

const TEXTS = path.join(process.cwd(), "data", "texts");
const parashahByStart = new Map(PARASHOT.map((portion) => [portion.start, portion.title]));
const bookCache = new Map<string, BookFile>();

let catalogCache: TextCatalog | null = null;
let verseProbe: { at: number; has: boolean } | null = null;

function catalog(): TextCatalog {
  if (catalogCache) return catalogCache;
  catalogCache = JSON.parse(readFileSync(path.join(TEXTS, "catalog.json"), "utf8")) as TextCatalog;
  return catalogCache;
}

function readBookFile(book: CatalogBook): BookFile {
  const relative = path.join(book.work, `${book.slug}.json`);
  const cached = bookCache.get(relative);
  if (cached) return cached;
  const parsed = JSON.parse(readFileSync(path.join(TEXTS, relative), "utf8")) as BookFile;
  bookCache.set(relative, parsed);
  return parsed;
}

/** SEO reads only committed public source text, never a user's project or library. */
export function publicBooks(): readonly CatalogBook[] {
  return catalog().books;
}

export function publicOpeningVerse(book: CatalogBook, chapter: number) {
  return readBookFile(book).verses.find((verse) => verse.chapter === chapter) ?? null;
}

export function findCatalogBook(bookParam: string): CatalogBook | null {
  const needle = bookParam.trim().toLowerCase();
  return (
    catalog().books.find(
      (book) => book.slug === needle || book.osis.toLowerCase() === needle,
    ) ?? null
  );
}

export function pickerDivisions(librarySlugs?: readonly string[]): PickerDivision[] {
  const books = catalog().books;
  if (librarySlugs) {
    const bySlug = new Map(books.map((book) => [book.slug, book]));
    return libraryPickerGroups(librarySlugs)
      .map((group) => ({
        id: group.id,
        title: group.title,
        books: group.books.flatMap((book) => {
          const row = bySlug.get(book.slug);
          if (!row || row.chapters.length === 0) return [];
          return [{ osis: book.osis, slug: book.slug, title: book.title, chapters: row.chapters.length }];
        }),
      }))
      .filter((group) => group.books.length > 0);
  }

  const byOsis = new Map(books.map((book) => [book.osis, book]));
  return READER_DIVISIONS.map((division) => ({
    id: division.id,
    title: division.title,
    books: division.books.map((book) => {
      const row = byOsis.get(book.osis);
      return {
        osis: book.osis,
        slug: book.slug,
        title: book.title,
        chapters: row?.chapters.length ?? 0,
      };
    }),
  }));
}

function neighbors(book: CatalogBook, chapter: number, librarySlugs: readonly string[]) {
  const books = catalog().books;
  const bySlug = new Map(books.map((item) => [item.slug, item]));
  const canon = books.map((item) => item.slug);
  const chapterIndex = book.chapters.indexOf(chapter);
  const pointer = (item: CatalogBook, number: number) => ({
    slug: item.slug,
    chapter: number,
    title: item.title,
    osis: item.osis,
  });
  const adjacentBook = (direction: "prev" | "next") => {
    const slug = neighborBookSlug(book.slug, direction, librarySlugs, canon);
    const item = slug ? bySlug.get(slug) : undefined;
    if (!item) return null;
    const number = direction === "prev" ? (item.chapters.at(-1) ?? 1) : (item.chapters[0] ?? 1);
    return pointer(item, number);
  };

  const prev = chapterIndex > 0 ? pointer(book, book.chapters[chapterIndex - 1]) : adjacentBook("prev");
  const next =
    chapterIndex >= 0 && chapterIndex < book.chapters.length - 1
      ? pointer(book, book.chapters[chapterIndex + 1])
      : adjacentBook("next");
  return { prev, next };
}

function withParashah(verse: Omit<ReaderVerse, "parashah">): ReaderVerse {
  return { ...verse, parashah: parashahByStart.get(verse.osisId) ?? null };
}

function chapterFromFile(book: CatalogBook, chapter: number): ReaderVerse[] | null {
  if (!book.chapters.includes(chapter)) return null;
  const file = readBookFile(book);
  const verses = file.verses.filter((verse) => verse.chapter === chapter);
  if (verses.length === 0) return null;
  return verses.map((verse) =>
    withParashah({
      osisId: verse.osisId,
      number: verse.number,
      original: verse.original,
      translation: verse.translation,
      omittedInBase: verse.omittedInBase,
    }),
  );
}

function publicClient(): SupabaseClient | null {
  const { url, key, configured } = supabaseEnv();
  if (!configured) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function databaseHasVerses(supabase: SupabaseClient): Promise<boolean> {
  if (verseProbe && Date.now() - verseProbe.at < 30_000) return verseProbe.has;
  const { count, error } = await supabase
    .from("verses")
    .select("id", { count: "exact", head: true });
  const has = !error && (count ?? 0) > 0;
  verseProbe = { at: Date.now(), has };
  return has;
}

type TranslationJoin = { body?: string; translation_id?: number } | { body?: string; translation_id?: number }[];

function translationBody(value: TranslationJoin | null, translationId: number | null): string {
  const rows = Array.isArray(value) ? value : value ? [value] : [];
  const match = rows.find((row) => translationId == null || row.translation_id === translationId);
  return match?.body?.trim() ?? rows[0]?.body?.trim() ?? "";
}

async function chapterFromDatabase(
  book: CatalogBook,
  chapter: number,
): Promise<ReaderVerse[] | null> {
  const supabase = publicClient();
  if (!supabase || !(await databaseHasVerses(supabase))) return null;

  const { data: bookRow, error: bookError } = await supabase
    .from("books")
    .select("id, work_id")
    .eq("slug", book.slug)
    .maybeSingle();
  if (bookError || !bookRow) return null;

  const { data: chapterRow, error: chapterError } = await supabase
    .from("chapters")
    .select("id")
    .eq("book_id", bookRow.id)
    .eq("number", chapter)
    .maybeSingle();
  if (chapterError || !chapterRow) return null;

  const { data: base } = await supabase
    .from("work_base_translations")
    .select("translation_id")
    .eq("work_id", bookRow.work_id)
    .maybeSingle();

  const { data: rows, error } = await supabase
    .from("verses")
    .select("osis_id, number, original_text, omitted_in_base, verse_translations(body, translation_id)")
    .eq("chapter_id", chapterRow.id)
    .order("number");
  if (error || !rows || rows.length === 0) return null;

  return rows.map((row) =>
    withParashah({
      osisId: String(row.osis_id),
      number: Number(row.number),
      original: String(row.original_text ?? ""),
      translation: translationBody(
        row.verse_translations as TranslationJoin | null,
        base?.translation_id == null ? null : Number(base.translation_id),
      ),
      omittedInBase: Boolean(row.omitted_in_base),
    }),
  );
}

export async function loadChapter(
  bookParam: string,
  chapter: number,
  librarySlugs?: readonly string[],
): Promise<ReaderChapter | null> {
  if (!Number.isInteger(chapter) || chapter < 1) return null;
  const book = findCatalogBook(bookParam);
  if (!book || !book.chapters.includes(chapter)) return null;

  const { configured } = supabaseEnv();
  let source: ReaderChapter["source"] = "files";
  let notice: string | null = null;
  let verses = await chapterFromDatabase(book, chapter);
  if (verses) {
    source = "database";
  } else {
    verses = chapterFromFile(book, chapter);
    if (!verses) return null;
    if (configured) {
      const supabase = publicClient();
      const loaded = supabase ? await databaseHasVerses(supabase) : false;
      notice = loaded
        ? "This chapter is not in the database yet. Showing the committed text."
        : "Showing the committed text. Supabase has no verses loaded yet.";
    }
  }

  const order = librarySlugs ?? catalog().books.map((item) => item.slug);
  const { prev, next } = neighbors(book, chapter, order);
  return {
    osis: book.osis,
    slug: book.slug,
    title: book.title,
    chapter,
    direction: book.direction,
    languageCode: book.languageCode,
    translationTitle: book.translationTitle,
    workTitle: book.work === "tanakh" ? "Hebrew Bible" : "New Testament",
    source,
    notice,
    verses,
    prev,
    next,
  };
}
