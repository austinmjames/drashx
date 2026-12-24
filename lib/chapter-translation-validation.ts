// Claude (#185): read-only single-chapter check of saved project translation edits.
// Compares the chapter's canonical verse ids with this project's edited rows using the pure
// `verseCoverage` helper. It never writes, repairs, imports or infers source text: ids and
// Hebrew/Greek text are passed through exactly as stored.
import { verseCoverage, type VerseCoverage } from "./verse-coverage";

export type ChapterVerse = { id: number; osis_id: string; number: number; suffix: string; omitted_in_base: boolean };
export type TranslationRow = { project_id: number; verse_id: number; body: string; is_edited: boolean };

export type ChapterTranslationCheck = {
  // Expected verses in canonical order that this project never edited (the base text shows).
  untouched: string[];
  // Expected verses the source deliberately omits (and the project did not write).
  omitted: string[];
  edited: number;
  // Rows that belong to another project; ignored, never reported by id.
  wrongProject: number;
  // Edited rows for verses outside this chapter, or edits with only blank text.
  stray: number;
  blankEdits: string[];
  coverage: VerseCoverage;
};

export function checkChapterTranslations(projectId: number, verses: readonly ChapterVerse[], rows: readonly TranslationRow[]): ChapterTranslationCheck {
  const byId = new Map(verses.map(verse => [verse.id, verse]));
  const saved: string[] = [];
  const blankEdits: string[] = [];
  let wrongProject = 0, stray = 0;
  for (const row of rows) {
    if (row.project_id !== projectId) { wrongProject++; continue; }
    if (!row.is_edited) continue;
    const verse = byId.get(row.verse_id);
    if (!verse) { stray++; continue; }
    if (!row.body.trim()) { blankEdits.push(verse.osis_id); continue; }
    saved.push(verse.osis_id);
  }
  const coverage = verseCoverage(verses.map(v => v.osis_id), saved, verses.filter(v => v.omitted_in_base).map(v => v.osis_id));
  return { untouched: coverage.missing, omitted: coverage.omitted, edited: coverage.covered, wrongProject, stray, blankEdits, coverage };
}

type Query = PromiseLike<{ data: unknown; error: unknown }> & {
  eq: (column: string, value: unknown) => Query; in: (column: string, values: unknown[]) => Query;
  order: (column: string) => Query; maybeSingle: () => PromiseLike<{ data: unknown; error: unknown }>;
};
export type ChapterCheckDb = { from: (table: string) => { select: (columns: string) => Query } };

// One chapter, two SELECTs, nothing else. RLS already limits the rows to project members.
export async function loadChapterTranslationCheck(db: ChapterCheckDb, projectId: number, bookSlug: string, chapterNumber: number): Promise<ChapterTranslationCheck | null> {
  const chapter = await db.from("chapters").select("id,books!inner(slug)").eq("number", chapterNumber).eq("books.slug", bookSlug).maybeSingle();
  if (chapter.error) throw new Error("The chapter could not be read.");
  const chapterRow = chapter.data as { id: number } | null;
  if (!chapterRow) return null;
  const verseResult = await db.from("verses").select("id,osis_id,number,suffix,omitted_in_base").eq("chapter_id", chapterRow.id).order("number").order("suffix");
  if (verseResult.error) throw new Error("The chapter could not be read.");
  const verses = verseResult.data as ChapterVerse[];
  const edits = await db.from("project_verse_translations").select("project_id,verse_id,body,is_edited").eq("project_id", projectId).in("verse_id", verses.map(v => v.id));
  if (edits.error) throw new Error("Saved translations could not be read.");
  return checkChapterTranslations(projectId, verses, edits.data as TranslationRow[]);
}
