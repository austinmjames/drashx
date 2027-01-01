"use server";
import { revalidatePath } from "next/cache";
import { currentUser } from "@/lib/supabase/server";
import { normalizeStudioDocument, studioFootnotes } from "@/lib/studio-document";
import { DOCUMENT_ITEM_LIMIT, normalizeDocument, type DocumentKind } from "@/lib/project-tools";
import type { CitationRecord } from "@/lib/citation-records";
import { listEntryRevisions, listRevisions, listVerseReviews, projectToolsAvailable, readProjectDocument, type ChapterReview, type RevisionItem, type VerseReview, type VerseReviews } from "@/lib/project-tools-server";
import { revisionChanges, type EntryContent, type RevisionChanges } from "@/lib/revision-changes";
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

const changed = "Someone else changed this list. Copy your changes, then reload the page.";
export async function saveDocument(project: number, kind: DocumentKind, key: string, revision: number, body: unknown): Promise<{ revision?: number; body?: unknown[]; error?: string }> {
  if (!KINDS.includes(kind) || typeof key !== "string" || key.length > 40 || !revisionOk(revision)) return { error: "These changes could not be read." };
  const checked = normalizeDocument(kind, body);
  if (checked.problem) return { error: checked.problem };
  const ctx = await session(project);
  if (!ctx) return { error: unavailable };
  let stored = checked.body;
  if (kind === "sources" && revision > 0) {
    // Sources this version cannot read go back exactly as they were. The revision ties them to the list being replaced.
    const now = await readProjectDocument(ctx.supabase, project, "sources", key);
    if (!now) return { error: "Your changes were not saved. Try again." };
    if (now.revision !== revision) return { error: changed };
    stored = [...checked.body, ...now.held ?? []];
    if (stored.length > DOCUMENT_ITEM_LIMIT.sources) return { error: `Keep this list to ${DOCUMENT_ITEM_LIMIT.sources.toLocaleString("en")} entries.` };
  }
  const { data, error } = await ctx.supabase.rpc("save_project_document", { p_project: project, p_kind: kind, p_key: key, p_revision: revision, p_body: stored });
  if (error?.code === "40001") return { error: changed };
  if (error?.code === "42501") return { error: "Only project editors can make changes." };
  if (error?.code === "22023") return { error: "This list is too large to save. Shorten some notes and try again." };
  if (error || typeof data !== "number") return { error: "Your changes were not saved. Try again." };
  return { revision: data, body: checked.body };
}

const movedText = { chapter: "This chapter’s status changed. Reload the page to see the latest.", verse: "This verse’s status changed. Reload the page to see the latest." };
async function moveReview<T>(project: number, item: "chapter" | "verse", itemId: number, action: string, revision: number): Promise<{ review?: T; error?: string }> {
  if (!id(itemId) || typeof action !== "string" || !revisionOk(revision)) return { error: `Choose a ${item} and try again.` };
  const ctx = await session(project);
  if (!ctx) return { error: unavailable };
  const values = { p_project: project, p_action: action, p_revision: revision };
  const { data, error } = item === "chapter" ? await ctx.supabase.rpc("transition_chapter_review", { ...values, p_chapter: itemId }) : await ctx.supabase.rpc("transition_verse_review", { ...values, p_verse: itemId });
  if (error?.code === "40001" || error?.code === "22023") return { error: movedText[item] };
  if (error?.code === "42501") return { error: `Only project admins can approve ${item}s.` };
  return error || !data ? { error: "The status was not saved. Try again." } : { review: data as T };
}
export async function moveChapterReview(project: number, chapter: number, action: string, revision: number) { return moveReview<ChapterReview>(project, "chapter", chapter, action, revision); }
export async function moveVerseReview(project: number, verse: number, action: string, revision: number) { return moveReview<VerseReview>(project, "verse", verse, action, revision); }
export async function verseReviews(project: number, chapter: number): Promise<VerseReviews | null> {
  const ctx = id(chapter) ? await session(project) : null;
  return ctx && listVerseReviews(ctx.supabase, project, chapter);
}

/** The project's sources, for citing one from an editor. */
export async function loadSources(project: number): Promise<{ records?: CitationRecord[]; error?: string }> {
  const ctx = await session(project);
  const document = ctx && await readProjectDocument(ctx.supabase, project, "sources");
  return document ? { records: document.body } : { error: "Your sources couldn’t be loaded. Try again." };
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

export async function earlierRevisions(project: number, before: number, chapter: number | null): Promise<{ items?: RevisionItem[]; error?: string }> {
  const ctx = id(before) && (chapter === null || id(chapter)) ? await session(project) : null;
  const items = ctx && await listRevisions(ctx.supabase, project, before, chapter);
  return items ? { items } : { error: "Earlier changes could not be loaded. Try again." };
}

type StoredRevision = { kind: RevisionItem["kind"]; entityId: number; content: EntryContent; current: EntryContent | null; seen: string | null };
/** The other saved versions this one can be compared with. */
export type SavedVersion = { id: number; replacedAt: string };
/** Compares one earlier version with the current wording. `seen` names the current wording, so a restore replaces only what was shown. */
export async function compareRevision(project: number, revision: number): Promise<{ changes?: RevisionChanges; seen?: string; versions?: SavedVersion[]; error?: string }> {
  const ctx = id(revision) ? await session(project) : null;
  if (!ctx) return { error: unavailable };
  const { data, error } = await ctx.supabase.rpc("read_project_revision", { p_project: project, p_revision: revision });
  if (error) return { error: "This version could not be loaded." };
  const row = data as StoredRevision | null;
  if (!row?.current || !row.seen) return { error: "This version is no longer available." };
  // Without the list, comparing with the current wording still works.
  const versions = (await listEntryRevisions(ctx.supabase, project, row.kind, row.entityId) ?? []).map(({ id: version, replacedAt }) => ({ id: version, replacedAt }));
  return { changes: revisionChanges(row.content, row.current), seen: row.seen, versions };
}

/** Compares two saved versions of the same entry, the earlier one first. */
export async function compareSavedRevisions(project: number, one: number, two: number): Promise<{ changes?: RevisionChanges; error?: string }> {
  const ctx = id(one) && id(two) && one !== two ? await session(project) : null;
  if (!ctx) return { error: unavailable };
  const [earlier, later] = await Promise.all([Math.min(one, two), Math.max(one, two)].map(revision => ctx.supabase.rpc("read_project_revision", { p_project: project, p_revision: revision })));
  if (earlier.error || later.error) return { error: "These versions could not be compared." };
  const before = earlier.data as StoredRevision | null, after = later.data as StoredRevision | null;
  if (!before || !after || before.kind !== after.kind || before.entityId !== after.entityId) return { error: "One of these versions is no longer available." };
  return { changes: revisionChanges(before.content, after.content) };
}

const asDocument = (kept: EntryContent) => normalizeStudioDocument(JSON.stringify(kept.document ?? { type: "doc", content: (kept.body ?? "").split(/\n+/u).map(text => ({ type: "paragraph", ...(text ? { content: [{ type: "text", text }] } : {}) })) }));

/** Puts earlier wording back through the same saves the editors use, so every access rule still applies. */
export async function restoreRevision(project: number, slug: string, revision: number, seen: string): Promise<{ error?: string; /** The current wording is not what was shown; compare again. */ changed?: boolean }> {
  const ctx = id(revision) && typeof seen === "string" && /^[0-9a-f]{32}$/.test(seen) ? await session(project) : null;
  if (!ctx) return { error: unavailable };
  const { supabase } = ctx;
  const { data } = await supabase.rpc("read_project_revision", { p_project: project, p_revision: revision });
  const row = data as StoredRevision | null;
  if (!row) return { error: "This version is no longer available." };
  const kept = row.content, notes = studioFootnotes(JSON.stringify(kept.notes ?? []));
  const missing = { error: "The original was deleted, so this version can’t be restored." };
  const failed = (code?: string) => code === "40001" ? { changed: true, error: "This entry changed after you opened this version. Nothing was replaced." }
    : { error: code === "42501" ? "You can only restore entries you are allowed to edit." : "This version was not restored. Nothing was changed." };
  // Checks the current wording is still what was shown, then keeps it. If either fails, nothing is replaced.
  const keep = async () => { const { data: done, error } = await supabase.rpc("keep_seen_wording", { p_project: project, p_kind: row.kind, p_entity: row.entityId, p_seen: seen }); return error ? failed(error.code) : done === true ? null : missing; };

  if (row.kind === "commentary") {
    const value = asDocument(kept);
    if (!value || !notes) return failed();
    const { data: done, error } = await supabase.rpc("restore_commentary_wording", { p_project: project, p_entry: row.entityId, p_seen: seen, p_style: kept.style, p_title: kept.title ?? "", p_body: value.body, p_document: value.document, p_end: kept.end ?? null, p_notes: notes });
    if (error) return failed(error.code);
    if (done === null) return missing;
  } else if (row.kind === "translation") {
    const [{ data: verse }, { data: current }, { data: currentNotes }] = await Promise.all([
      supabase.from("verses").select("chapters!inner(number,books!inner(slug))").eq("id", row.entityId).maybeSingle(),
      supabase.from("project_verse_translations").select("updated_at").eq("project_id", project).eq("verse_id", row.entityId).maybeSingle(),
      supabase.from("project_verse_translation_footnotes").select("sort_order,body").eq("project_id", project).eq("verse_id", row.entityId).order("sort_order"),
    ]);
    const chapter = (verse as unknown as { chapters: { number: number; books: { slug: string } } } | null)?.chapters;
    if (!chapter || !current) return missing;
    if (!notes || !kept.body || !currentNotes) return failed();
    const refused = await keep();
    if (refused) return refused;
    const { error } = await supabase.rpc("studio_save_translation_checked", { p_project: project, p_book: chapter.books.slug, p_chapter: chapter.number, p_verse: row.entityId, p_body: kept.body, p_notes: notes, p_edition: kept.edition ?? "standard", p_expected_updated_at: current.updated_at, p_expected_notes: currentNotes });
    if (error) return failed(error.code);
  } else {
    const { data: article } = await supabase.from("chapter_intro_articles").select("updated_at").eq("project_id", project).eq("id", row.entityId).maybeSingle();
    if (!article) return missing;
    if (!kept.body || !kept.title) return failed();
    const refused = await keep();
    if (refused) return refused;
    const { data: saved, error } = await supabase.from("chapter_intro_articles").update({ title: kept.title, body: kept.body, body_doc: kept.document ?? null })
      .eq("project_id", project).eq("id", row.entityId).eq("updated_at", article.updated_at).select("id").maybeSingle();
    if (error || !saved) return failed(error?.code ?? "40001");
  }
  revalidatePath(`/projects/${encodeURIComponent(slug)}`, "layout");
  return {};
}
