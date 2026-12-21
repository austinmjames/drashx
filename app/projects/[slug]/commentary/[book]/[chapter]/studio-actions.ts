"use server";
import { parseMentionTargets, mentionsInBody } from "@/lib/personal-review";
import { parseArticleReference } from "@/lib/article-reference";
import type { CommentaryNode } from "@/lib/commentary-document";
import { parseCommentaryPlacement } from "@/lib/commentary-placement";
import { parseProjectTranslationBase } from "@/lib/project-translation-base";

import { revalidatePath } from "next/cache";
import { canChangeProjectPost, canEditVersePost, canDeleteProjectCommentary, canReorderProjectCommentary } from "@/lib/project-post-access";
import { canSuggestCommentary } from "@/lib/suggested-edit";
import { normalizeStudioDocument, studioFootnotes } from "@/lib/studio-document";
import { commentaryContext, commentaryHref, type CommentaryRoute } from "./context";

export type StudioResult = { ok: boolean; message: string; positionConflict?: boolean; commentaryId?: number };

export async function mutateStudio(route: CommentaryRoute, form: FormData): Promise<StudioResult> {
  const { supabase, user, project, chapter, access, catalog, number } = await commentaryContext(route);
  const error = (message: string): StudioResult => ({ ok: false, message });
  const field = (key: string) => String(form.get(key) ?? "").trim();
  const op = field("op");
  const verseId = Number(field("verse"));
  const entry = Number(field("entry")) || null;
  const suppliedBase = field("translationBase");
  const translationBase = parseProjectTranslationBase(suppliedBase);
  if (suppliedBase && !translationBase) return error("Reopen the translation editor and try again.");
  if (!Number.isSafeInteger(verseId) || verseId < 1 || (entry !== null && (!Number.isSafeInteger(entry) || entry < 1))) {
    return error("Choose a verse and try again.");
  }

  const { data: verse } = await supabase.from("verses").select("id,number").eq("id", verseId).eq("chapter_id", chapter.id).maybeSingle();
  if (!verse) return error("This verse is not available in the project.");
  const replyOps = ["comment", "edit-reply", "delete-reply", "resolve-reply"];
  const suggestionOps = ["suggest-commentary", "accept-suggestion", "reject-suggestion", "withdraw-suggestion"];
  const commentaryOnVerse = (id: number) => supabase.from("commentaries").select("id,author_id")
    .eq("id", id).eq("project_id", project.id).eq("verse_id", verseId).maybeSingle();
  async function canReorder() {
    if (access.isAdmin) return true;
    if (!access.allows("edit_commentary")) return false;
    const { data } = await supabase.from("commentaries").select("author_id").eq("project_id", project.id).eq("verse_id", verseId);
    return canReorderProjectCommentary(access, (data ?? []).map(row => row.author_id), user.id);
  }

  let commentaryId: number | undefined;
  let failed = false;
  let message = "";
  if (suggestionOps.includes(op)) {
    if (!entry) return error("Choose a commentary first.");
    const { data: note } = await supabase.from("commentaries")
      .select("id,author_id,kind,title,body,body_doc,end_verse_id,updated_at")
      .eq("id", entry).eq("project_id", project.id).eq("verse_id", verseId).maybeSingle();
    if (!note) return error("That commentary is no longer available.");
    if (op === "suggest-commentary") {
      if (!canSuggestCommentary(access)) return error("You do not have access to suggest an edit.");
      if (canEditVersePost(access, note.author_id, user.id)) return error("Edit this commentary directly.");
      const value = normalizeStudioDocument(field("document"));
      const footnotes = studioFootnotes(form.get("footnotes"));
      if (!value) return error("Enter the suggested commentary text.");
      if (!footnotes) return error("Check the footnotes. Each needs a number and text.");
      const result = await supabase.from("commentary_suggested_edits").insert({
        project_id: project.id,
        commentary_id: entry,
        author_id: user.id,
        base_updated_at: note.updated_at,
        proposed_body: value.body,
        proposed_document: value.document,
        proposed_notes: footnotes,
      });
      if (result.error?.code === "42P01" || result.error?.code === "PGRST205") {
        return error("Suggested edits are not available yet.");
      }
      failed = Boolean(result.error);
      message = "Suggestion saved.";
    } else {
      const suggestionId = Number(field("suggestion"));
      if (!Number.isSafeInteger(suggestionId) || suggestionId < 1) return error("Choose a suggestion.");
      const { data: suggestion } = await supabase.from("commentary_suggested_edits")
        .select("id,author_id,status,base_updated_at,proposed_body,proposed_document,proposed_notes")
        .eq("id", suggestionId).eq("commentary_id", entry).eq("project_id", project.id).maybeSingle();
      if (!suggestion || suggestion.status !== "pending") return error("That suggestion is no longer pending.");
      if (op === "withdraw-suggestion") {
        if (suggestion.author_id !== user.id) return error("Only the person who suggested this edit can withdraw it.");
        const result = await supabase.from("commentary_suggested_edits").update({ status: "withdrawn" }).eq("id", suggestionId).eq("status", "pending").select("id");
        failed = Boolean(result.error || !result.data?.length);
        message = "Suggestion withdrawn.";
      } else {
        if (!canEditVersePost(access, note.author_id, user.id)) return error("Only the commentary author or an admin can review this suggestion.");
        if (op === "reject-suggestion") {
          const result = await supabase.from("commentary_suggested_edits").update({ status: "rejected" }).eq("id", suggestionId).eq("status", "pending").select("id");
          failed = Boolean(result.error || !result.data?.length);
          message = "Suggestion rejected.";
        } else if (new Date(note.updated_at).getTime() !== new Date(suggestion.base_updated_at).getTime()) {
          const result = await supabase.from("commentary_suggested_edits").update({ status: "stale" }).eq("id", suggestionId).eq("status", "pending").select("id");
          failed = Boolean(result.error || !result.data?.length);
          message = "The commentary changed. Ask for a new suggestion.";
          if (!failed) return { ok: false, message };
        } else {
          const outcome = await supabase.rpc("studio_save_commentary", {
            p_project: project.id,
            p_verse: verseId,
            p_entry: entry,
            p_style: note.kind,
            p_title: note.title ?? "",
            p_body: suggestion.proposed_body,
            p_document: suggestion.proposed_document,
            p_end: note.end_verse_id,
            p_notes: suggestion.proposed_notes ?? [],
          });
          if (outcome.error) return error("The suggestion could not be applied. The commentary is unchanged.");
          const result = await supabase.from("commentary_suggested_edits").update({ status: "accepted" }).eq("id", suggestionId).eq("status", "pending").select("id");
          failed = Boolean(result.error || !result.data?.length);
          message = "Suggestion accepted.";
        }
      }
    }
  } else if (replyOps.includes(op)) {
    if (!entry) return error("Choose a commentary first.");
    const { data: note } = await commentaryOnVerse(entry);
    if (!note) return error("That commentary is no longer available.");
    const body = field("comment");
    if (op === "comment" || op === "edit-reply") {
      if (!body || body.length > 4000) return error("Enter a reply of up to 4,000 characters.");
    }
    let mentionTargets:ReturnType<typeof parseMentionTargets>|undefined;
    if((op==="comment"||op==="edit-reply")&&form.has("mentionTargets")){
      const raw=field("mentionTargets");try{mentionTargets=raw.length<=4000?parseMentionTargets(JSON.parse(raw)):null;}catch{mentionTargets=null;}
      if(!mentionTargets||mentionsInBody(body,mentionTargets).length!==mentionTargets.length)return error("Choose tagged project members again.");
    }
    if (op === "comment") {
      if (!access.allows("add_replies")) return error("You do not have access to post replies.");
      const result = await supabase.from("project_commentary_discussions").insert({ commentary_id: entry, author_id: user.id, body, ...(mentionTargets?{mention_targets:mentionTargets}:{}) });
      failed = Boolean(result.error);
      message = "Reply posted.";
    } else {
      const replyId = Number(field("reply"));
      if (!Number.isSafeInteger(replyId) || replyId < 1) return error("Choose a reply.");
      const { data: reply } = await supabase.from("project_commentary_discussions").select("id,author_id,resolved_at")
        .eq("id", replyId).eq("commentary_id", entry).maybeSingle();
      if (!reply) return error("That reply is no longer available.");
      if (op === "edit-reply") {
        if (!canEditVersePost(access, reply.author_id, user.id)) return error("Only the reply author or an admin can edit it.");
        if (reply.author_id !== user.id && field("adminEditConfirmed") !== "1") return error("Confirm that you want to edit another author’s reply.");
        const result = await supabase.from("project_commentary_discussions").update({ body, ...(mentionTargets?{mention_targets:mentionTargets}:{}) }).eq("id", replyId).eq("commentary_id", entry).eq("author_id", reply.author_id).select("id");
        failed = Boolean(result.error || !result.data?.length);
        message = "Reply updated.";
      } else if (op === "delete-reply") {
        if (!canChangeProjectPost(access, "delete_replies", reply.author_id, user.id)) return error("Only the reply author or a project admin can delete it.");
        const result = await supabase.from("project_commentary_discussions").delete().eq("id", replyId).select("id");
        failed = Boolean(result.error || !result.data?.length);
        message = "Reply deleted.";
      } else {
        if (!canChangeProjectPost(access, "resolve_replies", note.author_id, user.id)) return error("Only the commentary author or a project admin can resolve replies.");
        const resolvedAt = field("resolution") === "reopen" ? null : new Date().toISOString();
        const result = await supabase.from("project_commentary_discussions").update({ resolved_at: resolvedAt }).eq("id", replyId).select("id");
        failed = Boolean(result.error || !result.data?.length);
        message = resolvedAt ? "Reply resolved." : "Reply reopened.";
      }
    }
  } else if (op === "reorder") {
    if (!await canReorder()) return error("Only a project admin can reorder commentary by multiple authors.");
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
    if (!await canReorder()) return error("Only a project admin can reorder commentary by multiple authors.");
    const delta = Number(field("delta"));
    if (!entry || (delta !== -1 && delta !== 1)) return error("Choose a note and direction.");
    const outcome = await supabase.rpc("studio_move_commentary", { p_project: project.id, p_verse: verseId, p_entry: entry, p_delta: delta });
    failed = Boolean(outcome.error);
    message = "Commentary order saved.";
  } else if (op === "delete") {
    if (!entry) return error("Choose the note to delete.");
    const { data: note } = await commentaryOnVerse(entry);
    if (!note || !canChangeProjectPost(access, "delete_commentary", note.author_id, user.id)) {
      return error("Only the commentary author or a project admin can delete it.");
    }
    if (!access.isAdmin) {
      const { data: others, error: replyError } = await supabase.from("project_commentary_discussions")
        .select("author_id").eq("commentary_id", entry).neq("author_id", user.id).limit(1);
      if (replyError) return error("The commentary replies could not be checked. Try again.");
      if (!canDeleteProjectCommentary(access, note.author_id, user.id, (others ?? []).map(row => row.author_id))) {
        return error("A project admin must delete commentary with replies from other authors.");
      }
    }
    const result = await supabase.from("commentaries").delete().eq("id", entry).eq("project_id", project.id).eq("verse_id", verseId).select("id");
    failed = Boolean(result.error || !result.data?.length);
    message = "Commentary deleted.";
  } else if (op === "reset-translation") {
    if (!access.allows("edit_translation")) return error("You do not have access to edit the translation.");
    const outcome = await supabase.rpc("studio_save_translation_exact", {
      p_project: project.id, p_book: catalog.slug, p_chapter: number, p_verse: verseId,
      p_body: null, p_notes: [], p_edition: translationBase ?? null,
    });
    if (outcome.error?.code === "40001") return error("The base translation changed. Reopen the editor and try again.");
    failed = Boolean(outcome.error);
    message = "Translation reset to base English.";
  } else if (op === "translation" || op === "commentary") {
    const footnotes = studioFootnotes(form.get("footnotes"));
    if (!footnotes) return error("Check the footnotes. Each needs a number and text.");
    if (op === "translation") {
      if (!access.allows("edit_translation")) return error("You do not have access to edit the translation.");
      const body = field("translation");
      if (!body || body.length > 20000) return error("Enter English text of up to 20,000 characters.");
      const args = { p_project: project.id, p_book: catalog.slug, p_chapter: number, p_verse: verseId, p_body: body, p_notes: footnotes };
      const outcome = await supabase.rpc("studio_save_translation_exact", {...args,p_edition:translationBase ?? null});
      if (outcome.error?.code === "40001") return error("The base translation changed. Copy your draft, then reopen the editor.");
      failed = Boolean(outcome.error);
      message = "Translation saved.";
    } else {
      if (entry) {
        const { data: note } = await commentaryOnVerse(entry);
        if (!note || !canEditVersePost(access, note.author_id, user.id)) {
          return error("Only the commentary author or an admin can edit it.");
        }
        if (note.author_id !== user.id && field("adminEditConfirmed") !== "1") return error("Confirm that you want to edit another author’s commentary.");
      } else if (!access.allows("add_commentary")) return error("You do not have access to add commentary.");
      let value = normalizeStudioDocument(field("document"));
      const style = field("style");
      const title = field("title");
      if (!value || !["lemma", "note", "callout"].includes(style) || (style === "callout" && !title) || title.length > 200) {
        return error("Enter commentary text. Callouts also need a title.");
      }
      const references: NonNullable<CommentaryNode["attrs"]>[] = [];
      function collect(node: CommentaryNode) {
        if (node.type === "articleReference" && node.attrs) references.push(node.attrs);
        node.content?.forEach(collect);
      }
      collect(value.document);
      if (references.length) {
        const ids = [...new Set(references.map(item => item.articleId))];
        if (ids.length > 50 || references.length > 100) return error("Use no more than 50 different article references in one note.");
        const { data: validArticles, error: lookupError } = await supabase.from("chapter_intro_articles").select("id,title")
          .eq("project_id", project.id).in("id", ids);
        if (lookupError || validArticles?.length !== ids.length) return error("An article reference is no longer available in this project. Remove it and try again.");
        const names = new Map(validArticles.map(row => [row.id, row.title?.trim() || "Untitled article"]));
        for (const reference of references) {
          const checked = parseArticleReference({ articleId: reference.articleId, label: names.get(reference.articleId) });
          if (!checked) return error("Choose a valid project article.");
          reference.label = checked.label;
        }
        value = normalizeStudioDocument(JSON.stringify(value.document));
        if (!value) return error("Check the article references in this note.");
      }
      let end: number | null = null;
      if (field("end")) {
        const endNumber = Number(field("end"));
        if (!Number.isInteger(endNumber) || endNumber <= verse.number) return error("Choose a later end verse in this chapter.");
        const { data } = await supabase.from("verses").select("id").eq("chapter_id", chapter.id).eq("number", endNumber).eq("suffix", "").maybeSingle();
        if (!data) return error("The end verse is not available.");
        end = data.id;
      }
      const args = { p_project: project.id, p_verse: verseId,
        p_style: style, p_title: title, p_body: value.body, p_document: value.document, p_end: end, p_notes: footnotes };
      const placementRequested = form.has("placement");
      const placement = placementRequested && entry == null && field("placement") === "anchored" ? parseCommentaryPlacement(form) : null;
      if (placementRequested && !placement) return error("Choose a valid position for your commentary.");
      const outcome = placement
        ? await supabase.rpc("studio_insert_commentary", { ...args, p_previous: placement.previous, p_next: placement.next })
        : await supabase.rpc("studio_save_commentary", { ...args, p_entry: entry });
      if (placement && outcome.error?.code === "40001") return {
        ok: false, message: "The note order changed while you were writing. Choose a new position to keep your draft.", positionConflict: true,
      };
      if (placement && ["PGRST202", "42883"].includes(outcome.error?.code ?? "")) {
        return error("Saving at a chosen position is not available yet. Your draft is still here.");
      }
      if (placement && !outcome.error && typeof outcome.data === "number" && Number.isSafeInteger(outcome.data)) commentaryId = outcome.data;
      failed = Boolean(outcome.error);
      message = "Commentary saved.";
    }
  } else return error("This editing action is not supported.");
  if (failed) return error("The change could not be saved. Check your access and try again.");
  // Commentary is read at request time. Refresh only the affected verse
  // panel; refreshing the whole reader can replace its continuously loaded chapter.
  if (op === "translation" || op === "reset-translation") {
    revalidatePath(commentaryHref(route));
    revalidatePath(`/projects/${encodeURIComponent(route.slug)}/english/${catalog.slug}/${number}`);
  }
  if(replyOps.includes(op))revalidatePath("/review");
  return { ok: true, message, commentaryId };
}
