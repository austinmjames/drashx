"use server";
import { parseTranslationWording } from "@/lib/translation-suggestions";
import { nestedRepliesAvailable } from "@/lib/reply-thread-feature";
import { parseMentionTargets, mentionsInBody, validReviewId } from "@/lib/personal-review";
import { refreshArticleReferences } from "@/lib/article-reference-check";
import { definiteCommentaryRejection } from "@/lib/commentary-save-outcome";
import { parseCommentaryPlacement } from "@/lib/commentary-placement";
import {translationDraftAvailable} from "@/lib/translation-draft-feature";
import {normalizeNamedTranslation,positiveNamedId,parseNamedTranslationMetadata} from "@/lib/named-project-translations";
import {readProjectTranslationFamilies} from "@/lib/project-translation-families-server";
import {readNamedProjectTranslations} from "@/lib/named-project-translations-server";
import { parseProjectTranslationBase } from "@/lib/project-translation-base";

import { submittedTags } from "@/lib/entry-tags";
import { saveEntryTags } from "@/lib/entry-tags-server";
import { revalidatePath } from "next/cache";
import { canChangeProjectPost, canEditVersePost, canDeleteProjectCommentary, canReorderProjectCommentary } from "@/lib/project-post-access";
import { normalizeStudioDocument, studioFootnotes } from "@/lib/studio-document";
import { commentaryContext, commentaryHref, type CommentaryRoute } from "./context";

export type StudioResult = { ok: boolean; message: string; positionConflict?: boolean; saveUnconfirmed?: boolean; commentaryId?: number;/** The response carries the refreshed page. */pageRefreshed?:boolean;translationCoverage?:import("@/lib/reader-coverage").TranslationCoverageChange };

export async function mutateStudio(route: CommentaryRoute, form: FormData): Promise<StudioResult> {
  const { supabase, user, project, book, chapter, access, catalog, number } = await commentaryContext(route);
  const error = (message: string): StudioResult => ({ ok: false, message });
  const field = (key: string) => String(form.get(key) ?? "").trim();
  const op = field("op");
  if (catalog.work === "quran" && (op === "translation" || op === "reset-translation")) return error("This Quran edition is read-only. Commentary can be edited.");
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
  const commentaryOnVerse = (id: number) => supabase.from("commentaries").select("id,author_id")
    .eq("id", id).eq("project_id", project.id).eq("verse_id", verseId).maybeSingle();
  async function canReorder() {
    if (access.isAdmin) return true;
    if (!access.allows("edit_commentary")) return false;
    const { data } = await supabase.from("commentaries").select("author_id").eq("project_id", project.id).eq("verse_id", verseId);
    return canReorderProjectCommentary(access, (data ?? []).map(row => row.author_id), user.id);
  }

  async function saveTranslation(body:string|null,notes:ReturnType<typeof studioFootnotes>){
    const args={p_project:project.id,p_book:catalog.slug,p_chapter:number,p_verse:verseId,p_body:body,p_notes:notes,p_edition:translationBase??null};
    const named=await readNamedProjectTranslations(supabase,project.id,book.work_id);
    if(named.state==="unavailable"||form.has("namedWorkId")&&named.state!=="ready")return {error:{code:"40001"}};
    if(named.state==="ready"){
      const active=named.items[0],work=positiveNamedId(field("namedWorkId")),rawId=field("namedEditionId");
      const id=rawId?positiveNamedId(rawId):null,rawName=field("namedTranslationName");
      const name=rawName?normalizeNamedTranslation(rawName):null;
      const token=field("translationRevision"),expected=studioFootnotes(form.get("translationExpectedNotes"));
      if(!active||!active.consistent||!named.editable||!form.has("namedEditionId")||work!==book.work_id||active.workId!==work
        ||(rawId&&!id)||active.editionId!==id||(rawName&&!name)||(body!==null&&!id&&!name)||(id&&name)||(body===null&&name)
        ||!translationBase||!expected||!token||(token!=="absent"&&(!Number.isFinite(Date.parse(token))||token.length>128)))return {error:{code:"40001"}};
      const metadataSupplied=form.has("namedAbbreviation")||form.has("namedEditionYear");
      const metadata=metadataSupplied?parseNamedTranslationMetadata(field("namedAbbreviation"),field("namedEditionYear")):null;
      if(metadataSupplied&&(!form.has("namedAbbreviation")||!form.has("namedEditionYear")||!metadata||!active?.metadataAvailable||id||body===null||!name))return {error:{code:"22023"}};
      const metadataArgs=metadata?{p_abbreviation:metadata.abbreviation,p_edition_year:metadata.editionYear}:{};
      if(!id&&body!==null&&name){
        const families=await readProjectTranslationFamilies(supabase,project.id),mode=field("familyMode");
        if(families.state==="unavailable"||families.state==="off"&&mode||families.state==="ready"&&(!families.editable||!['new','reuse'].includes(mode)))return {error:{code:"40001"}};
        if(families.state==="ready"){
          const anchor=mode==='reuse'?families.items.find(e=>e.editionId===positiveNamedId(field('familyAnchor'))):null;
          if(mode==='reuse'&&(!anchor||anchor.workId===work||anchor.name!==name||String(anchor.editionRevision)!==field('familyAnchorRevision')||String(anchor.familyRevision)!==field('familyRevision')||(anchor.familyId===null?'':String(anchor.familyId))!==field('familyId')))return {error:{code:"40001"}};
          return supabase.rpc(metadata?'studio_save_named_translation_family_metadata_checked':'studio_save_named_translation_family_checked',{...args,...metadataArgs,p_work:work,p_name:name,p_anchor:anchor?.editionId??null,p_anchor_revision:anchor?.editionRevision??0,p_family:anchor?.familyId??null,p_family_revision:anchor?.familyRevision??0,p_expected_updated_at:token==='absent'?null:token,p_expected_notes:expected.sort((a,b)=>a.sort_order-b.sort_order)});
        }
      }
      if(metadata&&name)return supabase.rpc("studio_save_named_translation_metadata_checked",{...args,...metadataArgs,p_work:work,p_name:name,p_expected_updated_at:token==="absent"?null:token,p_expected_notes:expected.sort((a,b)=>a.sort_order-b.sort_order)});
      return supabase.rpc("studio_save_named_translation_checked",{...args,p_work:work,p_edition_id:id,p_name:name,p_expected_updated_at:token==="absent"?null:token,p_expected_notes:expected.sort((a,b)=>a.sort_order-b.sort_order)});
    }
    const enabled=await translationDraftAvailable(supabase);
    if(enabled||form.has("translationRevision")||form.has("translationExpectedNotes")){
      const token=field("translationRevision"),expected=studioFootnotes(form.get("translationExpectedNotes"));
      if(!enabled||!translationBase||!expected||!token||(token!=="absent"&&(!Number.isFinite(Date.parse(token))||token.length>128)))return {error:{code:"40001"}};
      return supabase.rpc("studio_save_translation_checked",{...args,p_expected_updated_at:token==="absent"?null:token,p_expected_notes:expected.sort((a,b)=>a.sort_order-b.sort_order)});
    }
    return supabase.rpc("studio_save_translation_exact",args);
  }
  let commentaryId: number | undefined;
  let failed = false;
  let message = "", accepted = false;
  if (replyOps.includes(op)) {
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
      const replyTo=form.has("replyTo")?validReviewId(form.get("replyTo")):null;
      if(form.has("replyTo")&&(!await nestedRepliesAvailable(supabase)||!replyTo))return error("Choose an available reply target.");
      const result = await supabase.from("project_commentary_discussions").insert({ commentary_id: entry, author_id: user.id, body, ...(mentionTargets?{mention_targets:mentionTargets}:{}), ...(replyTo?{reply_to_id:replyTo}:{}) });
      if(result.error?.code==="42501")return error("This reply is unavailable. Your draft is still here.");
      if(result.error?.message==="This reply is resolved")return error("That reply is resolved. Mark it as unresolved to reply.");
      if(replyTo&&result.error&&["22023","42703","PGRST204"].includes(result.error.code))return error("That reply target is no longer available. Cancel or choose another reply.");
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
        if (result.error?.message === "This reply is resolved") return error("That reply is resolved. Mark it as unresolved to edit it.");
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
        message = resolvedAt ? "Marked as resolved." : "Marked as unresolved.";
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
    const outcome = await saveTranslation(null,[]);
    if (outcome.error?.code === "40001") return error(form.has("translationRevision")?"The translation or source edition changed. Reopen the editor before resetting.":"The base translation changed. Reopen the editor and try again.");
    failed = Boolean(outcome.error);
    message = "Translation reset to base English.";
  } else if (op === "accept-suggestion" || op === "decline-suggestion" || op === "withdraw-suggestion") {
    const reply = Number(field("reply"));
    if (!entry || !Number.isSafeInteger(reply) || reply < 1 || !(await commentaryOnVerse(entry)).data) return error("That suggestion is no longer available.");
    if (op === "withdraw-suggestion") {
      // One guarded database operation: refusal must still hold when the reply is locked.
      const result = await supabase.rpc("withdraw_commentary_suggestion", { p_project: project.id, p_entry: entry, p_reply: reply }).retry(false);
      if (result.error) return error("The suggestion could not be withdrawn. Try again.");
      if (result.data !== true) return error("That suggestion is no longer available.");
      message = "Suggestion withdrawn.";
    } else {
      const accept = op === "accept-suggestion";
      const outcome = await supabase.rpc("decide_commentary_suggestion", { p_reply: reply, p_accept: accept, p_seen: accept ? field("seen") : null }).retry(false);
      if (outcome.error?.code === "40001") return error("The commentary changed since this was shown. Reload to see it as it is now.");
      if (outcome.error?.code === "55000") return error("This suggestion was already decided. Reload to see the result.");
      if (outcome.error?.code === "42501") return error("Only the commentary author or an admin can decide.");
      failed = Boolean(outcome.error);
      message = accept ? "Edit accepted." : "Suggestion declined.";
    }
  } else if (op === "suggest-translation") {
    if (access.allows("edit_translation") || !access.allows("add_replies")) return error("You do not have access to suggest edits.");
    const footnotes = studioFootnotes(form.get("footnotes")), body = field("translation"), reason = field("reason");
    if (!footnotes) return error("Check the footnotes. Each needs a number and text.");
    if (!body || body.length > 20000) return error("Enter English text of up to 20,000 characters.");
    if (reason.length > 1000) return error("Keep the reason under 1,000 characters.");
    let base = null;
    try { base = parseTranslationWording(JSON.parse(field("seen"))); } catch {}
    if (!base) return error("Reopen the translation editor and try again.");
    const outcome = await supabase.rpc("suggest_translation_edit", { p_project: project.id, p_verse: verseId, p_base: base, p_reason: reason, p_body: body, p_notes: footnotes }).retry(false);
    if (outcome.error?.code === "40001") return error("The translation changed while you were writing. Copy your wording, then open it again.");
    if (outcome.error?.message === "Nothing was changed") return error("Change the wording before sending it.");
    if (outcome.error) return error("The suggestion could not be sent. Check your access and try again.");
    return { ok: true, message: "Suggestion sent." };
  } else if (op === "accept-suggestion-translation" || op === "decline-suggestion-translation" || op === "withdraw-suggestion-translation") {
    const choice = op.split("-")[0], suggestion = Number(field("reply"));
    if (!Number.isSafeInteger(suggestion) || suggestion < 1) return error("That suggestion is no longer available.");
    let edition: number | null = null;
    if (choice === "accept") {
      const named = await readNamedProjectTranslations(supabase, project.id, book.work_id);
      if (named.state === "unavailable") return error("The translation could not be checked. Try again.");
      edition = named.state === "ready" ? named.items[0]?.editionId ?? null : null;
      if (named.state === "ready" && !edition) return error("Edit a verse first to name this translation.");
    }
    const outcome = await supabase.rpc("settle_translation_suggestion", { p_project: project.id, p_suggestion: suggestion, p_choice: choice, p_named_edition: edition }).retry(false);
    if (outcome.error?.code === "40001") return error("The translation changed since this was suggested. Reload to see it as it is now.");
    if (outcome.error?.code === "55000") return error("This suggestion was already decided or withdrawn. Reload to see the result.");
    if (outcome.error?.code === "42501") return error("Only someone who can edit the translation can decide.");
    failed = Boolean(outcome.error);
    accepted = choice === "accept";
    message = accepted ? "Edit accepted." : choice === "decline" ? "Suggestion declined." : "Suggestion withdrawn.";
  } else if (op === "translation" || op === "commentary" || op === "suggest") {
    const footnotes = studioFootnotes(form.get("footnotes"));
    if (!footnotes) return error("Check the footnotes. Each needs a number and text.");
    if (op === "translation") {
      if (!access.allows("edit_translation")) return error("You do not have access to edit the translation.");
      const body = field("translation");
      if (!body || body.length > 20000) return error("Enter English text of up to 20,000 characters.");
      const outcome = await saveTranslation(body,footnotes);
      if (outcome.error?.code === "40001") return error(form.has("translationRevision")?"The translation or source edition changed. Your draft remains in the editor; reopen to review it.":"The base translation changed. Copy your draft, then reopen the editor.");
      failed = Boolean(outcome.error);
      message = "Translation saved.";
    } else {
      if (op === "suggest") {
        if (!entry || !access.allows("add_replies")) return error("You do not have access to suggest edits.");
        const { data: note } = await commentaryOnVerse(entry);
        if (!note) return error("That commentary is no longer available.");
        if (note.author_id === user.id) return error("This is your commentary. Edit it directly.");
      } else if (entry) {
        const { data: note } = await commentaryOnVerse(entry);
        if (!note || !canEditVersePost(access, note.author_id, user.id)) {
          return error("Only the commentary author or an admin can edit it.");
        }
        if (note.author_id !== user.id && field("adminEditConfirmed") !== "1") return error("Confirm that you want to edit another author’s commentary.");
      } else if (!access.allows("add_commentary")) return error("You do not have access to add commentary.");
      const tags = submittedTags(form.get("tags"));
      if (tags === undefined) return error("Check the tags and try again.");
      let value = normalizeStudioDocument(field("document"));
      const style = field("style");
      const title = field("title");
      if (!value || !["lemma", "note", "callout"].includes(style) || (style === "callout" && !title) || title.length > 200) {
        return error("Enter commentary text. Callouts also need a title.");
      }
      const wrongReference = await refreshArticleReferences(supabase, project.id, value.document, "note");
      if (wrongReference) return error(wrongReference);
      value = normalizeStudioDocument(JSON.stringify(value.document));
      if (!value) return error("Check the article references in this note.");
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
      if (op === "suggest") {
        const reason = field("reason");
        if (reason.length > 1000) return error("Keep the reason under 1,000 characters.");
        const outcome = await supabase.rpc("suggest_commentary_edit", { p_project: project.id, p_entry: entry, p_seen: field("seen"), p_reason: reason,
          p_style: style, p_title: title, p_body: value.body, p_document: value.document, p_end: end, p_notes: footnotes }).retry(false);
        if (outcome.error?.code === "40001") return error("The commentary changed while you were writing. Copy your wording, then open it again.");
        if (outcome.error?.code === "55000") return error("The previous suggestion was resolved. Reopen it or reload before sending another.");
        if (outcome.error?.message === "Nothing was changed") return error("Change the wording before sending it.");
        if (outcome.error) return error("The suggestion could not be sent. Check your access and try again.");
        return { ok: true, message: "Suggestion sent." };
      }
      const placementRequested = form.has("placement");
      const placement = placementRequested && entry == null && field("placement") === "anchored" ? parseCommentaryPlacement(form) : null;
      if (placementRequested && !placement) return error("Choose a valid position for your commentary.");
      const outcome = placement
        ? await supabase.rpc("studio_insert_commentary", { ...args, p_previous: placement.previous, p_next: placement.next }).retry(false)
        : await supabase.rpc("studio_save_commentary", { ...args, p_entry: entry }).retry(false);
      if (placement && outcome.error?.code === "40001") return {
        ok: false, message: "The note order changed while you were writing. Choose a new position to keep your draft.", positionConflict: true,
      };
      if (placement && ["PGRST202", "42883"].includes(outcome.error?.code ?? "")) {
        return error("Saving at a chosen position is not available yet. Your draft is still here.");
      }
      if (entry == null && outcome.error && !definiteCommentaryRejection(outcome.error.code)) return {
        ok:false, saveUnconfirmed:true, message:"The save could not be confirmed. Check the commentary list before trying again.",
      };
      if (placement && !outcome.error && typeof outcome.data === "number" && Number.isSafeInteger(outcome.data)) commentaryId = outcome.data;
      failed = Boolean(outcome.error);
      message = failed || await saveEntryTags(supabase, "commentary", entry ?? outcome.data, tags)
        ? "Commentary saved." : "Commentary saved, but its tags were not. Add them again.";
    }
  } else return error("This editing action is not supported.");
  if (failed) return error("The change could not be saved. Check your access and try again.");
  // Commentary is read at request time. Refresh only the affected verse
  // panel; refreshing the whole reader can replace its continuously loaded chapter.
  if (op === "translation" || op === "reset-translation" || accepted) {
    revalidatePath(commentaryHref(route));
    revalidatePath(`/projects/${encodeURIComponent(route.slug)}/english/${catalog.slug}/${number}`);
  }
  const refreshPage = replyOps.includes(op) && field("inPlace") !== "1";
  if (refreshPage) revalidatePath("/review");
  return { ok: true, message, commentaryId, ...(refreshPage?{pageRefreshed:true}:{}), ...((op==="translation"||op==="reset-translation"||accepted)?{translationCoverage:{project:route.slug,verseId,edited:op!=="reset-translation"}}:{}) };
}
