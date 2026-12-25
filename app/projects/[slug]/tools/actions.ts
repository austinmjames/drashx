"use server";
import { revalidatePath } from "next/cache";
import { currentUser } from "@/lib/supabase/server";
import { normalizeStudioDocument, studioFootnotes } from "@/lib/studio-document";
import { normalizeDocument, type DocumentKind } from "@/lib/project-tools";
import { listRevisions, projectToolsAvailable, type ChapterReview, type RevisionItem } from "@/lib/project-tools-server";
import { createEditionSnapshot } from "@/lib/edition-snapshot";

const KINDS: readonly string[] = ["sources", "outline", "glossary", "style_guide", "layouts", "alignment"] satisfies DocumentKind[];
const id = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0;
const revisionOk = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;
async function session(project: unknown) {
  if (!id(project)) return null;
  const { supabase, user } = await currentUser();
  return supabase && user && await projectToolsAvailable(supabase, project) ? { supabase, project } : null;
}
const unavailable = "Project tools are not available. Reload the page and try again.";

export async function saveDocument(project: number, kind: DocumentKind, key: string, revision: number, body: unknown): Promise<{ revision?: number; body?: unknown[]; error?: string }> {
  if (!KINDS.includes(kind) || typeof key !== "string" || key.length > 40 || !revisionOk(revision)) return { error: "These changes could not be read." };
  const checked = normalizeDocument(kind, body);
  if (checked.problem) return { error: checked.problem };
  const ctx = await session(project);
  if (!ctx) return { error: unavailable };
  const { data, error } = await ctx.supabase.rpc("save_project_document", { p_project: project, p_kind: kind, p_key: key, p_revision: revision, p_body: checked.body });
  if (error?.code === "40001") return { error: "Someone else changed this list. Copy your changes, then reload the page." };
  if (error?.code === "42501") return { error: "Only project editors can make changes." };
  if (error || typeof data !== "number") return { error: "Your changes were not saved. Try again." };
  return { revision: data, body: checked.body };
}

export async function moveChapterReview(project: number, chapter: number, action: string, revision: number): Promise<{ review?: ChapterReview; error?: string }> {
  if (!id(chapter) || typeof action !== "string" || !revisionOk(revision)) return { error: "Choose a chapter and try again." };
  const ctx = await session(project);
  if (!ctx) return { error: unavailable };
  const { data, error } = await ctx.supabase.rpc("transition_chapter_review", { p_project: project, p_chapter: chapter, p_action: action, p_revision: revision });
  if (error?.code === "40001" || error?.code === "22023") return { error: "This chapter’s status changed. Reload the page to see the latest." };
  if (error?.code === "42501") return { error: "Only project admins can approve chapters." };
  return error || !data ? { error: "The status was not saved. Try again." } : { review: data as ChapterReview };
}

export async function recordEdition(project: number, number: number, metadata: Record<string, string>, printable: string[], details: { books: number; trim: string }): Promise<{ edition?: { number: number; snapshot: unknown; createdAt: string }; error?: string }> {
  const made = createEditionSnapshot({ editionNumber: number, metadata, printable });
  if (!made.snapshot) return { error: made.issues.some(issue => issue.code === "missing-title") ? "Add a title before recording this edition." : "Check the title and copyright fields." };
  if (!details || !Number.isSafeInteger(details.books) || typeof details.trim !== "string" || details.trim.length > 40) return { error: "Check the export settings." };
  const ctx = await session(project);
  if (!ctx) return { error: unavailable };
  const snapshot = { ...made.snapshot, details: { books: details.books, trim: details.trim } };
  const { error } = await ctx.supabase.rpc("record_project_edition", { p_project: project, p_number: number, p_snapshot: snapshot });
  if (error?.code === "40001") return { error: "Someone else recorded this edition. Reload the page." };
  if (error?.code === "42501") return { error: "Only project admins can record an edition." };
  return error ? { error: "The edition was not recorded. Try again." } : { edition: { number, snapshot, createdAt: new Date().toISOString() } };
}

export async function earlierRevisions(project: number, before: number): Promise<{ items?: RevisionItem[]; error?: string }> {
  const ctx = id(before) ? await session(project) : null;
  const items = ctx && await listRevisions(ctx.supabase, project, before);
  return items ? { items } : { error: "Earlier changes could not be loaded. Try again." };
}

type Kept = { title?: string | null; body?: string; document?: unknown; style?: string; end?: number | null; notes?: unknown; edition?: string };
const asDocument = (kept: Kept) => normalizeStudioDocument(JSON.stringify(kept.document ?? { type: "doc", content: (kept.body ?? "").split(/\n+/u).map(text => ({ type: "paragraph", ...(text ? { content: [{ type: "text", text }] } : {}) })) }));

/** Puts earlier wording back through the same saves the editors use, so every access rule still applies. */
export async function restoreRevision(project: number, slug: string, revision: number): Promise<{ error?: string }> {
  const ctx = id(revision) ? await session(project) : null;
  if (!ctx) return { error: unavailable };
  const { supabase } = ctx;
  const { data } = await supabase.rpc("read_project_revision", { p_project: project, p_revision: revision });
  const row = data as { kind: "commentary" | "translation" | "article"; entityId: number; content: Kept } | null;
  if (!row) return { error: "This version is no longer available." };
  const kept = row.content, notes = studioFootnotes(JSON.stringify(kept.notes ?? []));
  const missing = { error: "The original was deleted, so this version can’t be restored." };
  const failed = (code?: string) => ({ error: code === "42501" ? "You can only restore entries you are allowed to edit." : code === "40001" ? "This entry changed while you were restoring it. Reload the page and try again." : "This version was not restored. Nothing was changed." });
  // The wording being replaced is kept first. If that fails, nothing is replaced.
  const keep = async () => { const { data: done, error } = await supabase.rpc("keep_current_wording", { p_project: project, p_kind: row.kind, p_entity: row.entityId }); return !error && done === true; };

  if (row.kind === "commentary") {
    const { data: entry } = await supabase.from("commentaries").select("verse_id").eq("project_id", project).eq("id", row.entityId).maybeSingle();
    if (!entry) return missing;
    const value = asDocument(kept);
    if (!value || !notes) return failed();
    if (!await keep()) return failed();
    const { error } = await supabase.rpc("studio_save_commentary", { p_project: project, p_verse: entry.verse_id, p_entry: row.entityId, p_style: kept.style, p_title: kept.title ?? "", p_body: value.body, p_document: value.document, p_end: kept.end ?? null, p_notes: notes });
    if (error) return failed(error.code);
  } else if (row.kind === "translation") {
    const [{ data: verse }, { data: current }, { data: currentNotes }] = await Promise.all([
      supabase.from("verses").select("chapters!inner(number,books!inner(slug))").eq("id", row.entityId).maybeSingle(),
      supabase.from("project_verse_translations").select("updated_at,is_edited").eq("project_id", project).eq("verse_id", row.entityId).maybeSingle(),
      supabase.from("project_verse_translation_footnotes").select("sort_order,body").eq("project_id", project).eq("verse_id", row.entityId).order("sort_order"),
    ]);
    const chapter = (verse as unknown as { chapters: { number: number; books: { slug: string } } } | null)?.chapters;
    if (!chapter || !current?.is_edited) return missing;
    if (!notes || !kept.body || !currentNotes) return failed();
    if (!await keep()) return failed();
    const { error } = await supabase.rpc("studio_save_translation_checked", { p_project: project, p_book: chapter.books.slug, p_chapter: chapter.number, p_verse: row.entityId, p_body: kept.body, p_notes: notes, p_edition: kept.edition ?? "standard", p_expected_updated_at: current.updated_at, p_expected_notes: currentNotes });
    if (error) return failed(error.code);
  } else {
    const { data: article } = await supabase.from("chapter_intro_articles").select("updated_at").eq("project_id", project).eq("id", row.entityId).maybeSingle();
    if (!article) return missing;
    if (!kept.body || !kept.title) return failed();
    if (!await keep()) return failed();
    const { data: saved, error } = await supabase.from("chapter_intro_articles").update({ title: kept.title, body: kept.body, body_doc: kept.document ?? null })
      .eq("project_id", project).eq("id", row.entityId).eq("updated_at", article.updated_at).select("id").maybeSingle();
    if (error || !saved) return failed(error?.code ?? "40001");
  }
  revalidatePath(`/projects/${encodeURIComponent(slug)}`, "layout");
  return {};
}
