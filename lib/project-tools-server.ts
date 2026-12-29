import type { SupabaseClient } from "@supabase/supabase-js";
import {readProjectDxtBaseChapter} from "./project-dxt-base";
import { bundledEdition } from "./bundled-translation-editions";
import { parseDocument, readingLanguage, type DocumentBodies, type DocumentKind, type ProjectDocument } from "./project-tools";
import { readProjectTranslationSettings, standardTranslationSlug, workingTranslation } from "./project-translation-base";
import { findCatalogBook } from "./scripture";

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

export type ToolVerse = { id: number; osis: string; label: string; original: string; base: string; translation: string; edited: boolean; lemmas: string[] };
export type ToolChapter = { language: string; verses: ToolVerse[] };
type Row = { id: number; osis_id: string; number: number; suffix: string; original_text: string; verse_translations: { translation_id: number; body: string }[] };

/** One chapter as the project shows it, beside the base text it started from. */
export async function loadToolChapter(db: DB, project: number, book: { id: number; slug: string; language: string }, chapter: number, withLemmas: boolean): Promise<ToolChapter | null> {
  const found = await db.from("chapters").select("id").eq("book_id", book.id).eq("number", chapter).maybeSingle();
  if (found.error || !found.data) return null;
  const catalog = findCatalogBook(book.slug);
  const [verses, settings, standard] = await Promise.all([
    db.from("verses").select("id,osis_id,number,suffix,original_text,verse_translations(translation_id,body)").eq("chapter_id", found.data.id).order("number").order("suffix"),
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
  return { language: readingLanguage(book.language), verses: rows.map(row => {
    const standardBody = row.verse_translations.find(item => item.translation_id === standard?.data?.id)?.body ?? "";
    const base = workingTranslation(edition, standardBody, edition==="dxt-2026"?dxtMap.get(row.osis_id):asv?.get(row.osis_id));
    const own = edited.get(row.id);
    return { id: row.id, osis: row.osis_id, label: `${row.number}${row.suffix}`, original: row.original_text, base, translation: own ?? base, edited: own !== undefined, lemmas: lemmas.get(row.id) ?? [] };
  }) };
}

export type RevisionItem = { id: number; kind: "commentary" | "translation" | "article"; title: string; replacedAt: string; replacedBy: string | null; canRestore: boolean; /** No verse for a chapter article; null for an article about a book or the whole project. */ reference: { slug: string; title: string; chapter: number; verse: string | null } | null };
export async function listRevisions(db: DB, project: number, before: number | null, chapter: number | null = null): Promise<RevisionItem[] | null> {
  const { data, error } = await db.rpc("list_project_revisions", { p_project: project, p_before: before, p_chapter: chapter });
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
