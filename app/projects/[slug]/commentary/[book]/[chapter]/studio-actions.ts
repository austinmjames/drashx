"use server";

import { revalidatePath } from "next/cache";
import { normalizeStudioDocument, studioFootnotes } from "@/lib/studio-document";
import { commentaryContext, commentaryHref, type CommentaryRoute } from "./context";

export type StudioResult = { ok: boolean; message: string };

export async function mutateStudio(route: CommentaryRoute, form: FormData): Promise<StudioResult> {
  const { supabase, user, project, chapter, canEdit, isOwner, catalog, number } = await commentaryContext(route);
  const error = (message: string): StudioResult => ({ ok: false, message });
  const field = (key: string) => String(form.get(key) ?? "").trim();
  const op = field("op");
  const verseId = Number(field("verse"));
  const entry = Number(field("entry")) || null;
  if (!Number.isSafeInteger(verseId) || verseId < 1 || (entry !== null && (!Number.isSafeInteger(entry) || entry < 1))) {
    return error("Choose a verse and try again.");
  }

  const { data: verse } = await supabase.from("verses").select("id,number").eq("id", verseId).eq("chapter_id", chapter.id).maybeSingle();
  if (!verse) return error("This verse is not available in the project.");
  const replyOps = ["comment", "edit-reply", "delete-reply", "resolve-reply"];
  if (!replyOps.includes(op) && !canEdit) return error("Only project owners and editors can change the text.");

  let failed = false;
  let message = "";
  if (replyOps.includes(op)) {
    if (!entry) return error("Choose a commentary first.");
    const { data: note } = await supabase.from("commentaries").select("id,author_id")
      .eq("id", entry).eq("project_id", project.id).eq("verse_id", verseId).maybeSingle();
    if (!note) return error("That commentary is no longer available.");
    const body = field("comment");
    if (op === "comment" || op === "edit-reply") {
      if (!body || body.length > 4000) return error("Enter a reply of up to 4,000 characters.");
    }
    if (op === "comment") {
      const result = await supabase.from("project_commentary_discussions").insert({ commentary_id: entry, author_id: user.id, body });
      failed = Boolean(result.error);
      message = "Reply posted.";
    } else {
      const replyId = Number(field("reply"));
      if (!Number.isSafeInteger(replyId) || replyId < 1) return error("Choose a reply.");
      const { data: reply } = await supabase.from("project_commentary_discussions").select("id,author_id,resolved_at")
        .eq("id", replyId).eq("commentary_id", entry).maybeSingle();
      if (!reply) return error("That reply is no longer available.");
      if (op === "edit-reply") {
        if (reply.author_id !== user.id) return error("Only the reply author can edit it.");
        const result = await supabase.from("project_commentary_discussions").update({ body }).eq("id", replyId).select("id");
        failed = Boolean(result.error || !result.data?.length);
        message = "Reply updated.";
      } else if (op === "delete-reply") {
        if (reply.author_id !== user.id && !isOwner) return error("Only the reply author or project owner can delete it.");
        const result = await supabase.from("project_commentary_discussions").delete().eq("id", replyId).select("id");
        failed = Boolean(result.error || !result.data?.length);
        message = "Reply deleted.";
      } else {
        if (note.author_id !== user.id) return error("Only the commentary author can resolve replies.");
        const resolvedAt = field("resolution") === "reopen" ? null : new Date().toISOString();
        const result = await supabase.from("project_commentary_discussions").update({ resolved_at: resolvedAt }).eq("id", replyId).select("id");
        failed = Boolean(result.error || !result.data?.length);
        message = resolvedAt ? "Reply resolved." : "Reply reopened.";
      }
    }
  } else if (op === "reorder") {
    const raw = field("order");
    let order: unknown;
    try { order = raw.length <= 12000 ? JSON.parse(raw) : null; } catch { order = null; }
    if (!Array.isArray(order) || order.length < 2 || order.length > 500 ||
      !order.every(id => Number.isSafeInteger(id) && id > 0) || new Set(order).size !== order.length) {
      return error("Choose a valid commentary order.");
    }
    const outcome = await supabase.rpc("studio_reorder_commentary", { p_project: project.id, p_verse: verseId, p_order: order });
    if (outcome.error?.code === "22023") return error("The notes changed. Refresh before reordering.");
    failed = Boolean(outcome.error);
    message = "Commentary order saved.";
  } else if (op === "move") {
    const delta = Number(field("delta"));
    if (!entry || (delta !== -1 && delta !== 1)) return error("Choose a note and direction.");
    const outcome = await supabase.rpc("studio_move_commentary", { p_project: project.id, p_verse: verseId, p_entry: entry, p_delta: delta });
    failed = Boolean(outcome.error);
    message = "Commentary order saved.";
  } else if (op === "delete") {
    if (!entry) return error("Choose the note to delete.");
    const result = await supabase.from("commentaries").delete().eq("id", entry).eq("project_id", project.id).eq("verse_id", verseId).select("id");
    failed = Boolean(result.error || !result.data?.length);
    message = "Commentary deleted.";
  } else if (op === "reset-translation") {
    const outcome = await supabase.rpc("save_project_english", { p_project_id: project.id,
      p_book_slug: catalog.slug, p_chapter: number, p_verse_id: verseId, p_body: null });
    failed = Boolean(outcome.error);
    message = "Translation reset to base English.";
  } else if (op === "translation" || op === "commentary") {
    const footnotes = studioFootnotes(form.get("footnotes"));
    if (!footnotes) return error("Check the footnotes. Each needs a number and text.");
    if (op === "translation") {
      const body = field("translation");
      if (!body || body.length > 20000) return error("Enter English text of up to 20,000 characters.");
      const outcome = await supabase.rpc("studio_save_translation", { p_project: project.id, p_book: catalog.slug,
        p_chapter: number, p_verse: verseId, p_body: body, p_notes: footnotes });
      failed = Boolean(outcome.error);
      message = "Translation saved.";
    } else {
      const value = normalizeStudioDocument(field("document"));
      const style = field("style");
      const title = field("title");
      if (!value || !["lemma", "note", "callout"].includes(style) || (style === "callout" && !title) || title.length > 200) {
        return error("Enter commentary text. Callouts also need a title.");
      }
      let end: number | null = null;
      if (field("end")) {
        const endNumber = Number(field("end"));
        if (!Number.isInteger(endNumber) || endNumber <= verse.number) return error("Choose a later end verse in this chapter.");
        const { data } = await supabase.from("verses").select("id").eq("chapter_id", chapter.id).eq("number", endNumber).eq("suffix", "").maybeSingle();
        if (!data) return error("The end verse is not available.");
        end = data.id;
      }
      const outcome = await supabase.rpc("studio_save_commentary", { p_project: project.id, p_verse: verseId, p_entry: entry,
        p_style: style, p_title: title, p_body: value.body, p_document: value.document, p_end: end, p_notes: footnotes });
      failed = Boolean(outcome.error);
      message = "Commentary saved.";
    }
  } else return error("This editing action is not supported.");
  if (failed) return error("The change could not be saved. Check your access and try again.");
  revalidatePath(commentaryHref(route));
  revalidatePath(`/projects/${encodeURIComponent(route.slug)}/english/${catalog.slug}/${number}`);
  return { ok: true, message };
}
