import type { SupabaseClient } from "@supabase/supabase-js";
import {readProjectDxtBaseChapter} from "./project-dxt-base";
import { bundledEdition } from "./bundled-translation-editions";
import { parseDocument, readingLanguage, type DocumentBodies, type DocumentKind, type ProjectDocument } from "./project-tools";
import { type ProjectTranslationBase, readProjectTranslationSettings, standardTranslationSlug, workingTranslation } from "./project-translation-base";
import { findCatalogBook } from "./scripture";
import type { TextCheckVerse } from "./translation-text-check";

type DB = SupabaseClient;
/** The database decides. A missing migration, a switched-off feature and a nonmember all read as "off". */
export async function projectToolsAvailable(db: DB, project: number): Promise<boolean> {
  const { data, error } = await db.rpc("project_tools_available", { p_project: project });
  return !error && data === true;
}
/** null means the document could not be read, which is never the same as an empty one. */
export async function readProjectDocument<K extends DocumentKind>(db: DB, project: number, kind: K, key = ""): Promise<ProjectDocument<DocumentBodies[K]> | null> {
  const { data, error } = await db.rpc("read_project_document", { p_project: project, p_kind: kind, p_key: key });
  return error ? null : parseDocument(kind, data);
}

export type ToolVerse = { id: number; osis: string; label: string; number: number; original: string; base: string; translation: string; edited: boolean; lemmas: string[]; omitted: boolean; fromSelected: boolean };
export type ToolChapter = { language: string; edition: ProjectTranslationBase; verses: ToolVerse[] };
type Row = { id: number; osis_id: string; number: number; suffix: string; omitted_in_base: boolean; original_text: string; verse_translations: { translation_id: number; body: string }[] };

/** One chapter as the project shows it, beside the base text it started from. */
export async function loadToolChapter(db: DB, project: number, book: { id: number; slug: string; language: string }, chapter: number, withLemmas: boolean): Promise<ToolChapter | null> {
  const found = await db.from("chapters").select("id").eq("book_id", book.id).eq("number", chapter).maybeSingle();
  if (found.error || !found.data) return null;
  const catalog = findCatalogBook(book.slug);
  const [verses, settings, standard] = await Promise.all([
    db.from("verses").select("id,osis_id,number,suffix,omitted_in_base,original_text,verse_translations(translation_id,body)").eq("chapter_id", found.data.id).order("number").order("suffix"),
    readProjectTranslationSettings(db, project),
    catalog ? db.from("translations").select("id").eq("slug", standardTranslationSlug(catalog.work)).maybeSingle() : null,
  ]);
  if (verses.error || standard?.error) throw new Error("The chapter could not be read.");
  const rows = verses.data as Row[], ids = rows.map(row => row.id);
  const [edits, tokens] = await Promise.all([
    db.from("project_verse_translations").select("verse_id,body").eq("project_id", project).eq("is_edited", true).in("verse_id", ids),
    withLemmas ? db.from("verse_tokens").select("verse_id,lemma").in("verse_id", ids).not("lemma", "is", null).limit(5000) : null,
  ]);
  if (edits.error || tokens?.error) throw new Error("The chapter could not be read.");
  const edited = new Map((edits.data as { verse_id: number; body: string }[]).map(row => [row.verse_id, row.body]));
  const lemmas = new Map<number, string[]>();
  for (const token of (tokens?.data ?? []) as { verse_id: number; lemma: string }[]) lemmas.set(token.verse_id, [...(lemmas.get(token.verse_id) ?? []), token.lemma]);
  const edition = settings?.edition ?? "standard", asv = catalog && edition === "asv-1901" ? bundledEdition(catalog)?.bodies : undefined;
  const dxt=edition==="dxt-2026"?await readProjectDxtBaseChapter(db,project,found.data.id,rows):null;
  if(edition==="dxt-2026"&&!dxt)throw new Error("The selected DXT base could not be read.");
  const dxtMap=new Map(dxt?.verses.map(v=>[v.osisId,v.body])??[]);
  return { language: readingLanguage(book.language), edition, verses: rows.map(row => {
    const standardBody = row.verse_translations.find(item => item.translation_id === standard?.data?.id)?.body ?? "";
    const base = workingTranslation(edition, standardBody, edition==="dxt-2026"?dxtMap.get(row.osis_id):asv?.get(row.osis_id));
    const own = edited.get(row.id);
    return { id: row.id, osis: row.osis_id, label: `${row.number}${row.suffix}`, number: row.number, omitted: row.omitted_in_base, fromSelected: edition !== "asv-1901" || Boolean(asv?.get(row.osis_id)?.trim()), original: row.original_text, base, translation: own ?? base, edited: own !== undefined, lemmas: lemmas.get(row.id) ?? [] };
  }) };
}

type BookRow = Omit<Row, "original_text"> & { chapter_id: number };
/** Every page of a read that can pass the 1,000-row limit. */
async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; from < 20_000; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error) throw new Error("The book could not be read.");
    rows.push(...data as T[]);
    if ((data as T[]).length < 1000) return rows;
  }
  throw new Error("The book is too long to check.");
}
/** The text of one whole book, only as far as checking it for gaps needs. */
export async function loadBookText(db: DB, project: number, book: { id: number; slug: string }): Promise<{ edition: ProjectTranslationBase; verses: TextCheckVerse[] }> {
  const catalog = findCatalogBook(book.slug);
  const [chapters, settings, standard] = await Promise.all([
    db.from("chapters").select("id,number").eq("book_id", book.id).order("number"),
    readProjectTranslationSettings(db, project),
    catalog ? db.from("translations").select("id").eq("slug", standardTranslationSlug(catalog.work)).maybeSingle() : null,
  ]);
  if (chapters.error || standard?.error) throw new Error("The book could not be read.");
  const numbers = new Map((chapters.data as { id: number; number: number }[]).map(row => [row.id, row.number])), ids = [...numbers.keys()];
  const [rows, edits] = await Promise.all([
    allRows<BookRow>((from, to) => db.from("verses").select("id,chapter_id,osis_id,number,suffix,omitted_in_base,verse_translations(translation_id,body)")
      .in("chapter_id", ids).eq("verse_translations.translation_id", standard?.data?.id ?? 0).order("id").range(from, to)),
    allRows<{ verse_id: number; body: string }>((from, to) => db.from("project_verse_translations").select("verse_id,body,verses!inner(chapter_id)")
      .eq("project_id", project).eq("is_edited", true).in("verses.chapter_id", ids).order("verse_id").range(from, to)),
  ]);
  const own = new Map(edits.map(row => [row.verse_id, row.body])), edition = settings?.edition ?? "standard";
  const asv = catalog && edition === "asv-1901" ? bundledEdition(catalog)?.bodies : undefined, dxt = new Map<string, string>();
  if (edition === "dxt-2026") for (let at = 0; at < ids.length; at += 8) {
    const read = await Promise.all(ids.slice(at, at + 8).map(id => readProjectDxtBaseChapter(db, project, id, rows.filter(row => row.chapter_id === id))));
    for (const chapter of read) { if (!chapter) throw new Error("The selected DXT base could not be read."); for (const verse of chapter.verses) dxt.set(verse.osisId, verse.body); }
  }
  const verses = rows.map(row => {
    const standardBody = row.verse_translations.find(item => item.translation_id === standard?.data?.id)?.body ?? "", selected = edition === "dxt-2026" ? dxt.get(row.osis_id) : asv?.get(row.osis_id);
    return { chapter: numbers.get(row.chapter_id)!, number: row.number, label: `${row.number}${row.suffix}`, omitted: row.omitted_in_base,
      base: workingTranslation(edition, standardBody, selected), fromSelected: edition !== "asv-1901" || Boolean(selected?.trim()), own: own.get(row.id) };
  }).sort((a, b) => a.chapter - b.chapter || a.number - b.number || a.label.localeCompare(b.label));
  return { edition, verses };
}

export type RevisionItem = { id: number; kind: "commentary" | "translation" | "article"; entityId: number; title: string; replacedAt: string; replacedBy: string | null; canRestore: boolean; /** No verse for a chapter article; null for an article about a book or the whole project. */ reference: { slug: string; title: string; chapter: number; verse: string | null } | null };
export async function listRevisions(db: DB, project: number, before: number | null, chapter: number | null = null): Promise<RevisionItem[] | null> {
  const { data, error } = await db.rpc("list_project_revisions", { p_project: project, p_before: before, p_chapter: chapter });
  return error || !Array.isArray(data) ? null : data as RevisionItem[];
}
/** Every saved version of one entry, newest first. An entry keeps 20 at most, so one page holds them all. */
export async function listEntryRevisions(db: DB, project: number, kind: RevisionItem["kind"], entity: number): Promise<RevisionItem[] | null> {
  const { data, error } = await db.rpc("list_project_revisions", { p_project: project, p_kind: kind, p_entity: entity });
  return error || !Array.isArray(data) ? null : data as RevisionItem[];
}
export type Review = { state: "draft" | "in_review" | "changes_requested" | "approved"; revision: number; updatedAt: string; updatedBy: string | null };
export type ChapterReview = Review & { chapterId: number };
export type VerseReview = Review & { verseId: number };
export type ChapterReviews = { canEdit: boolean; canApprove: boolean; reviews: ChapterReview[] };
export async function listChapterReviews(db: DB, project: number): Promise<ChapterReviews | null> {
  const { data, error } = await db.rpc("list_chapter_reviews", { p_project: project });
  return error || !data ? null : data as ChapterReviews;
}
export type VerseReviews = { canEdit: boolean; canApprove: boolean; verses: { id: number; label: string }[]; reviews: VerseReview[] };
export async function listVerseReviews(db: DB, project: number, chapter: number): Promise<VerseReviews | null> {
  const { data, error } = await db.rpc("list_verse_reviews", { p_project: project, p_chapter: chapter });
  return error || !data ? null : data as VerseReviews;
}
export type RecordedEdition = { number: number; snapshot: unknown; createdAt: string };
export async function listEditions(db: DB, project: number): Promise<RecordedEdition[] | null> {
  const { data, error } = await db.rpc("list_project_editions", { p_project: project });
  return error || !Array.isArray(data) ? null : data as RecordedEdition[];
}
