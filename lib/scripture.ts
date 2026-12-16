import { readFileSync } from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { bundledEdition } from "@/lib/bundled-translation-editions";
import { standardTranslationSlug } from "@/lib/project-translation-base";
import { PARASHOT } from "@/data/parashot";
import type { PickerDivision, ReaderChapter, ReaderVerse } from "@/lib/reader-types";
import { isTranslationSlug, type PublicTranslationChoice } from "@/lib/public-translation-choice";
import { supabaseEnv } from "@/lib/supabase/env";
import { libraryPickerGroups, neighborBookSlug } from "@/lib/library";
import { READER_DIVISIONS } from "@/scripts/catalog";
import type { BookFile, CatalogBook, TextCatalog } from "@/scripts/text-types";

const TEXTS = path.join(process.cwd(), "data", "texts");
const parashahByStart = new Map(PARASHOT.map((portion) => [portion.start, portion.title]));
const bookCache = new Map<string, BookFile>();

let catalogCache: TextCatalog | null = null;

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

/** The committed public translation, independent of any writing project. */
export function publicReferenceVerse(book: CatalogBook, chapter: number, verse: number) {
  return book.chapters.includes(chapter)
    ? readBookFile(book).verses.find(item => item.chapter === chapter && item.number === verse) ?? null
    : null;
}

const searchableText = (value: string) => value.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/\s+/g," ").trim();

const verseSearchCache = new Map<string,{normalized:string;detail:string;chapter:number;verse:number}[]>();
export function searchPublicVerseText(query: string, limit = 4) {
  const needle = searchableText(query);
  if (!/[\p{L}]/u.test(needle) || needle.length < 3) return [];
  const results: {book:string;chapter:number;verse:number;title:string;detail:string}[] = [];
  const hebrew = /[\p{Script=Hebrew}]/u.test(needle);
  const greek = /[\p{Script=Greek}]/u.test(needle);
  for (const book of publicBooks()) {
    if (hebrew && book.direction !== "rtl" || greek && book.languageCode !== "grc") continue;
    const key = `${book.slug}:${hebrew || greek ? "original" : "english"}`;
    let index = verseSearchCache.get(key);
    if (!index) {
      index = readBookFile(book).verses.map(verse => {
        const text = (hebrew || greek) ? verse.original : verse.translation;
        return {normalized:searchableText(text),detail:text.slice(0,180),chapter:verse.chapter,verse:verse.number};
      });
      verseSearchCache.set(key,index);
    }
    for (const verse of index) {
      if (!verse.normalized.includes(needle)) continue;
      results.push({book:book.slug,chapter:verse.chapter,verse:verse.verse,title:book.title,detail:verse.detail});
      if (results.length >= limit) return results;
    }
  }
  return results;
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
  // The probe only explains a file fallback. Avoid a full-table count and
  // per-process clock reads in the normal chapter prerender path.
  const { data, error } = await supabase.from("verses").select("id").limit(1);
  return !error && (data?.length ?? 0) > 0;
}

type TranslationJoin = { body?: string; translation_id?: number } | { body?: string; translation_id?: number }[];

function translationBody(value: TranslationJoin | null, translationId: number | null): string {
  const rows = Array.isArray(value) ? value : value ? [value] : [];
  const preferred = translationId == null
    ? undefined
    : rows.find((row) => row.translation_id === translationId)?.body?.trim();
  return preferred || rows.find((row) => row.body?.trim())?.body?.trim() || "";
}

async function chapterFromDatabase(
  book: CatalogBook,
  chapter: number,
  projectStandard: boolean,
): Promise<{ verses: ReaderVerse[]; choices: PublicTranslationChoice[]; baseTitle?: string } | null> {
  const supabase = publicClient();
  if (!supabase) return null;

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

  const [{ data: base }, { data: rows, error }, { data: editions }, pinned] = await Promise.all([
    supabase.from("work_base_translations").select("translation_id,translations(title)")
      .eq("work_id", bookRow.work_id).maybeSingle(),
    supabase.from("verses")
      .select("osis_id, number, original_text, omitted_in_base, verse_translations(body, translation_id)")
      .eq("chapter_id", chapterRow.id).order("number"),
    supabase.from("translations")
      .select("id,slug,title,verse_translations!inner(verses!inner(chapters!inner()))")
      .eq("license", "public-domain").eq("language_code", "en")
      .eq("verse_translations.verses.chapters.book_id", bookRow.id)
      .limit(1, { referencedTable: "verse_translations" }).order("title"),
    projectStandard ? supabase.from("translations").select("id,title").eq("slug", standardTranslationSlug(book.work)).maybeSingle() : null,
  ]);
  if (error || !rows || rows.length === 0) return null;

  const preferredId = projectStandard ? pinned?.data?.id : base?.translation_id;
  const baseId = preferredId == null ? null : Number(preferredId);
  const committed = projectStandard ? new Map(readBookFile(book).verses.filter(v => v.chapter === chapter).map(v => [v.osisId, v.translation])) : null;
  const byId = new Map<number, PublicTranslationChoice>();
  for (const edition of editions ?? []) {
    const id = Number(edition.id);
    if (id === baseId || edition.title === book.translationTitle || !Number.isSafeInteger(id) || !isTranslationSlug(edition.slug) ||
        typeof edition.title !== "string" || !edition.title.trim()) continue;
    byId.set(id, { slug: edition.slug, title: edition.title.trim() });
  }
  const verses = rows.map((row) => {
    const translations = Array.isArray(row.verse_translations) ? row.verse_translations : [];
    const alternatives = Object.fromEntries(translations.flatMap(translation => {
      const edition = byId.get(Number(translation.translation_id));
      const body = translation.body?.trim();
      return edition && body ? [[edition.slug, body]] : [];
    }));
    return withParashah({
      osisId: String(row.osis_id),
      number: Number(row.number),
      original: String(row.original_text ?? ""),
      translation: projectStandard
        ? translations.find(translation => translation.translation_id === baseId)?.body?.trim() || committed?.get(row.osis_id) || ""
        : translationBody(row.verse_translations as TranslationJoin | null, baseId),
      ...(Object.keys(alternatives).length ? { publicTranslationTexts: alternatives } : {}),
      omittedInBase: Boolean(row.omitted_in_base),
    });
  });
  const joinedBase = Array.isArray(base?.translations) ? base.translations[0] : base?.translations;
  return { verses, choices: [...byId.values()], baseTitle: (projectStandard ? pinned?.data?.title?.trim() ?? book.translationTitle : joinedBase?.title?.trim()) || undefined };
}

export async function loadChapter(
  bookParam: string,
  chapter: number,
  librarySlugs?: readonly string[],
  projectStandard = false,
): Promise<ReaderChapter | null> {
  if (!Number.isInteger(chapter) || chapter < 1) return null;
  const book = findCatalogBook(bookParam);
  if (!book || !book.chapters.includes(chapter)) return null;

  const { configured } = supabaseEnv();
  let source: ReaderChapter["source"] = "files";
  let notice: string | null = null;
  const loaded = await chapterFromDatabase(book, chapter, projectStandard);
  let verses = loaded?.verses ?? null;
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

  const bundle = bundledEdition(book);
  const choices = loaded?.choices ?? [];
  if (bundle) {
    const { edition, bodies } = bundle;
    if (!choices.some(choice => choice.slug === edition.slug)) choices.push(edition);
    verses = verses.map(verse => {
      const bundled = bodies.get(verse.osisId);
      if (!bundled || verse.publicTranslationTexts?.[edition.slug]) return verse;
      return { ...verse, publicTranslationTexts: { ...verse.publicTranslationTexts, [edition.slug]: bundled } };
    });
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
    translationTitle: loaded?.baseTitle ?? book.translationTitle,
    ...(choices.length ? { publicTranslationChoices: choices } : {}),
    workTitle: book.work === "tanakh" ? "Hebrew Bible" : "New Testament",
    source,
    notice,
    verses,
    prev,
    next,
  };
}
