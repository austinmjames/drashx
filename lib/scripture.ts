import { DXT_EXACT_REVIEWED_BOOKS } from "@/data/dxt-exact-reviewed-books";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { bundledOriginalEditions } from "@/lib/bundled-original-editions";
import { bundledEditions } from "@/lib/bundled-translation-editions";
import { projectTranslationEditingStatus } from "@/lib/catalog-rights";
import { standardTranslationSlug } from "@/lib/project-translation-base";
import { PARASHOT } from "@/data/parashot";
import type { PickerDivision, ReaderChapter, ReaderVerse } from "@/lib/reader-types";
import { isTranslationSlug, type PublicTranslationChoice } from "@/lib/public-translation-choice";
import { supabaseEnv } from "@/lib/supabase/env";
import { libraryPickerGroups, neighborBookSlug } from "@/lib/library";
import { canSearchScripture, normalizeScriptureQuery, scriptureSearchLanguage, scripturePageSize, type ScriptureCorpus, type ScriptureSearchFilter } from "@/lib/scripture-search";
import { READER_DIVISIONS } from "@/scripts/catalog";
import { EXPANSION_COLLECTIONS, collectionForBookSlug, scriptureWorkTitle } from "@/data/scripture-collections";
import { scriptureSearchLang } from "@/lib/scripture-display";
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

/** Stable ordinal of the committed public source; used only by the build-qualified search index. */
export function publicSearchVerseAtOrdinal(book: CatalogBook, ordinal: number) {
  return Number.isSafeInteger(ordinal) && ordinal >= 0 ? readBookFile(book).verses[ordinal] ?? null : null;
}

type VerseMatch = {book:string;chapter:number;verse:number;title:string;detail:string};
const verseSearchCache = new Map<string,{normalized:string;text:string;chapter:number;verse:number}[]>();
function* matchingPublicVerses(query: string, filter?: {corpus: ScriptureCorpus;book:string}): Generator<VerseMatch> {
  if (!canSearchScripture(query)) return;
  const needle = normalizeScriptureQuery(query);
  const language = scriptureSearchLanguage(query);
  for (const book of publicBooks()) {
    if (filter?.corpus && filter.corpus !== "all" && book.work !== filter.corpus || filter?.book && book.slug !== filter.book) continue;
    if (language !== "en" && scriptureSearchLang(book.languageCode) !== language) continue;
    const key = `${book.slug}:${language !== "en" ? "original" : "english"}`;
    let index = verseSearchCache.get(key);
    if (!index) {
      index = readBookFile(book).verses.map(verse => {
        const text = language !== "en" ? verse.original : `${verse.original} ${verse.translation}`.trim();
        return {normalized:normalizeScriptureQuery(text),text: language !== "en" ? verse.original : (verse.translation || verse.original),chapter:verse.chapter,verse:verse.number};
      });
      verseSearchCache.set(key,index);
    }
    for (const verse of index) {
      if (verse.normalized.includes(needle)) yield {book:book.slug,chapter:verse.chapter,verse:verse.verse,title:book.title,detail:verse.text};
    }
  }
}
export function searchPublicVerseText(query: string, limit = 4) {
  const results: VerseMatch[] = [];
  if (limit <= 0) return results;
  for (const verse of matchingPublicVerses(query)) {
    results.push({...verse,detail:verse.detail.slice(0,180)});
    if (results.length >= limit) break;
  }
  return results;
}
/** Canonical ordering, filtered before pagination. Count without retaining all matches. */
export function searchPublicVersePage(query: string, filter: ScriptureSearchFilter) {
  const results: VerseMatch[] = [];
  let total = 0;
  const start = (filter.page-1)*scripturePageSize;
  for (const verse of matchingPublicVerses(query, filter)) {
    if (total >= start && results.length < scripturePageSize) results.push(verse);
    total++;
  }
  return {results,total,page:filter.page};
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
  const bible = READER_DIVISIONS.map((division) => ({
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
  const seenExpansionSlugs = new Set<string>();
  const expansion = EXPANSION_COLLECTIONS.map((collection) => ({
    id: collection.id,
    title: collection.pickerTitle,
    books: collection.books.flatMap((book) => {
      const row = byOsis.get(book.osis);
      if (!row || row.chapters.length === 0 || seenExpansionSlugs.has(book.slug)) return [];
      seenExpansionSlugs.add(book.slug);
      return [{ osis: book.osis, slug: book.slug, title: book.title, chapters: row.chapters.length }];
    }),
  })).filter((group) => group.books.length > 0);
  return [...bible, ...expansion];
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

// Bound the entire catalog lookup, not each sequential database call.
const publicChapterBudgetMs = 1800;
type ChapterCatalogResult =
  | { status: "loaded"; verses: ReaderVerse[]; choices: PublicTranslationChoice[]; baseTitle?: string }
  | { status: "unconfigured" | "missing" | "unavailable" };

type TranslationJoin = { body?: string; translation_id?: number } | { body?: string; translation_id?: number }[];

function translationBody(value: TranslationJoin | null, translationId: number | null): string {
  const rows = Array.isArray(value) ? value : value ? [value] : [];
  const preferred = translationId == null
    ? undefined
    : rows.find((row) => row.translation_id === translationId)?.body?.trim();
  return preferred || rows.find((row) => row.body?.trim())?.body?.trim() || "";
}

// Keep the same book-wide eligibility and shared deadline. During rolling
// deployments, only absence from the PostgREST schema cache permits the
// previous lookup; permission, network, and database failures do not retry.
async function bookTranslationAvailability(supabase: SupabaseClient, bookId: number, signal: AbortSignal) {
  const result = await supabase.rpc("public_book_translation_availability", { p_book_id: bookId }, { get: true })
    .order("title").abortSignal(signal).retry(false);
  if (result.error?.code !== "PGRST202" || signal.aborted) return result;
  return supabase.from("translations")
    .select("id,slug,title,verse_translations!inner(verses!inner(chapters!inner()))")
    .eq("license", "public-domain").eq("language_code", "en")
    .eq("verse_translations.verses.chapters.book_id", bookId)
    .limit(1, { referencedTable: "verse_translations" }).order("title").abortSignal(signal).retry(false);
}

async function chapterFromDatabase(
  book: CatalogBook,
  chapter: number,
  projectStandard: boolean,
): Promise<ChapterCatalogResult> {
  const supabase = publicClient();
  if (!supabase) return { status: "unconfigured" };
  const signal = AbortSignal.timeout(publicChapterBudgetMs);

  const { data: bookRow, error: bookError } = await supabase
    .from("books")
    .select("id, work_id")
    .eq("slug", book.slug)
    .abortSignal(signal).retry(false).maybeSingle();
  if (bookError) return { status: "unavailable" };
  if (!bookRow) return { status: "missing" };

  const { data: chapterRow, error: chapterError } = await supabase
    .from("chapters")
    .select("id")
    .eq("book_id", bookRow.id)
    .eq("number", chapter)
    .abortSignal(signal).retry(false).maybeSingle();
  if (chapterError) return { status: "unavailable" };
  if (!chapterRow) return { status: "missing" };

  const [{ data: base, error: baseError }, { data: rows, error }, { data: editions, error: editionsError }, pinned] = await Promise.all([
    supabase.from("work_base_translations").select("translation_id,translations(title)")
      .eq("work_id", bookRow.work_id).abortSignal(signal).retry(false).maybeSingle(),
    supabase.from("verses")
      .select("osis_id, number, original_text, omitted_in_base, verse_translations(body, translation_id)")
      .eq("chapter_id", chapterRow.id).order("number").abortSignal(signal).retry(false),
    bookTranslationAvailability(supabase, bookRow.id, signal),
    projectStandard ? supabase.from("translations").select("id,title").eq("slug", standardTranslationSlug(book.work)).abortSignal(signal).retry(false).maybeSingle() : null,
  ]);
  if (error || baseError || editionsError || pinned?.error) return { status: "unavailable" };
  if (!rows || rows.length === 0) return { status: "missing" };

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
  return { status: "loaded", verses, choices: [...byId.values()], baseTitle: (projectStandard ? pinned?.data?.title?.trim() ?? book.translationTitle : joinedBase?.title?.trim()) || undefined };
}

export async function loadChapter(
  bookParam: string,
  chapter: number,
  librarySlugs?: readonly string[],
  projectStandard = false,
  sourceMode: "native-canonical" | "database" = "native-canonical",
): Promise<ReaderChapter | null> {
  if (!Number.isInteger(chapter) || chapter < 1) return null;
  const book = findCatalogBook(bookParam);
  if (!book || !book.chapters.includes(chapter)) return null;

  let source: ReaderChapter["source"] = "files";
  let notice: string | null = null;
  // These 66 committed books are the canonical JPS 1917/WEB base editions.
  // Their public original/base records are identical to the online catalog.
  // Keep the base local rather than waiting for an online lookup on every
  // chapter; bundled alternatives still populate below. Other works and
  // explicit database-catalog callers retain their existing online lookup.
  let native: ReaderVerse[] | null = null;
  if (sourceMode === "native-canonical" && (book.work === "tanakh" || book.work === "nt")) {
    try { native = chapterFromFile(book, chapter); } catch { /* Missing bundle: use the online catalog. */ }
  }
  const lookup = native ? null : await chapterFromDatabase(book, chapter, projectStandard);
  const loaded = lookup?.status === "loaded" ? lookup : null;
  let verses = native ?? loaded?.verses ?? null;
  if (loaded) {
    source = "database";
  }
  if (!verses) {
    verses = chapterFromFile(book, chapter);
    if (!verses) return null;
    if (lookup?.status === "unavailable") notice = "Online Scripture is unavailable. Showing the committed text.";
    else if (lookup?.status === "missing") notice = "This chapter is not in the database yet. Showing the committed text.";
  }

  const choices = loaded?.choices ?? [];
  const here = verses;
  const bundles = bundledEditions(book).filter(({ bodies }) => here.some(verse => bodies.has(verse.osisId)));
  for (const { edition } of bundles) if (!choices.some(choice => choice.slug === edition.slug)) choices.push(edition);
  // Other languages are fetched when picked, so most readers never download them.
  const included = bundles.filter(({ edition }) => !edition.language);
  if (included.length) verses = verses.map(verse => {
    const texts = Object.fromEntries(included.flatMap(({ edition, bodies }) => { const body = bodies.get(verse.osisId); return body ? [[edition.slug, body]] : []; }));
    return Object.keys(texts).length ? { ...verse, publicTranslationTexts: { ...texts, ...verse.publicTranslationTexts } } : verse;
  });
  const originalBundles=bundledOriginalEditions(book,()=>new Set(readBookFile(book).verses.map(verse=>verse.osisId)));
  const chapterVerses=verses;
  const originalChoices=originalBundles.filter(({bodies})=>chapterVerses.some(verse=>bodies.has(verse.osisId))).map(({edition})=>edition);
  if(originalChoices.length)verses=verses.map(verse=>{
    const texts=Object.fromEntries(originalBundles.flatMap(({edition,bodies})=>{const text=bodies.get(verse.osisId);return text===undefined?[]:[[edition.slug,text]];}));
    return Object.keys(texts).length?{...verse,publicOriginalTexts:texts}:verse;
  });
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
    translationEditing: projectTranslationEditingStatus(book, catalog().works?.find(work => work.slug === book.work)),
    ...(choices.length ? { publicTranslationChoices: choices } : {}),
    ...(!projectStandard && process.env.DRASHX_SCRIPTURE_EDITIONS_ENABLED === "1" ? { sourceEditionDiscovery: true } : {}),
    ...(originalChoices.length?{publicOriginalChoices:originalChoices}:{}),
    workTitle: scriptureWorkTitle(book.work),
    work: book.work,
    chapterLabel: collectionForBookSlug(book.slug)?.chapterLabel ?? "Chapter",
    verseLabel: collectionForBookSlug(book.slug)?.verseLabel ?? "Verse",
    ...((book.work === "quran" || DXT_EXACT_REVIEWED_BOOKS.some(work=>work.id===book.work)) ? { sourceAttribution: [book.attribution, book.translationAttribution].filter(Boolean).join("\n\n") } : {}),
    showWorkTitle: chapter === (book.chapters[0] ?? 1),
    source,
    notice,
    verses,
    prev,
    next,
  };
}
