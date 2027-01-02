"use server";

import { nestedRepliesAvailable, articleMentionsAvailable, replyBranchesAvailable } from "@/lib/reply-thread-feature";
import { parseMentionTargets, mentionsInBody } from "@/lib/personal-review";
import { projectArticlesHref } from "@/lib/article-manager";
import { revalidatePath } from "next/cache";
import {articleCharacterCount,articleLengthError,effectiveArticleLimit,PRO_ARTICLE_LIMIT} from "@/lib/article-length";
import {loadArticleLimit} from "@/lib/article-limit-server";
import { refreshArticleReferences } from "@/lib/article-reference-check";
import { submittedTags } from "@/lib/entry-tags";
import { saveEntryTags } from "@/lib/entry-tags-server";
import { inspectIntroDocument } from "@/lib/chapter-intro-document";
import type { StudioResult } from "../studio-actions";
import { commentaryContext, commentaryHref, type CommentaryRoute } from "../context";
import { introHref, introsBack, getIntro, resolveIntroTabs, choicesFor, introList } from "./data";

/** New wording from a member who cannot change the article (#154). The article stays as it is until an editor accepts. */
export async function suggestIntro(route: CommentaryRoute, id: number, seen: string, input: FormData): Promise<{ error?: string; sent?: true }> {
  const ctx = await commentaryContext(route);
  if (ctx.canEdit || !ctx.access.allows("add_replies")) return { error: "You do not have access to suggest edits." };
  const prior = await getIntro(ctx, id);
  if (!prior) return { error: "This article is not available." };
  const title = String(input.get("title") ?? "").trim(), reason = String(input.get("reason") ?? "").trim();
  if (!title || title.length > 200) return { error: "Enter a title of 1–200 characters." };
  if (reason.length > 1000) return { error: "Keep the reason under 1,000 characters." };
  let parsed = inspectIntroDocument(String(input.get("document") ?? ""));
  if (parsed.ok) {
    const wrong = await refreshArticleReferences(ctx.supabase, ctx.project.id, parsed.document, "article");
    if (wrong) return { error: wrong };
    parsed = inspectIntroDocument(JSON.stringify(parsed.document));
  }
  const plan = await loadArticleLimit(ctx.supabase, ctx.project.id), oldCount = articleCharacterCount(prior.article.body);
  if (!parsed.ok) return { error: parsed.reason === "length" ? articleLengthError(plan, oldCount) : parsed.reason === "empty" ? "Enter article text." : "Check the article formatting or footnotes. Your wording is still here." };
  if (parsed.count > effectiveArticleLimit(plan, oldCount)) return { error: articleLengthError(plan, oldCount) };
  const { error } = await ctx.supabase.rpc("suggest_article_edit", { p_project: ctx.project.id, p_article: id, p_seen: seen, p_reason: reason, p_title: title, p_body: parsed.body, p_document: parsed.document }).retry(false);
  if (error?.code === "40001") return { error: "The article changed while you were writing. Copy your wording, then open it again." };
  if (error?.message === "Nothing was changed") return { error: "Change the wording before sending it." };
  if (error) return { error: "The suggestion could not be sent. Check your access and try again." };
  revalidatePath(introHref(route, id));
  return { sent: true };
}

export async function settleIntroSuggestion(route: CommentaryRoute, id: number, input: FormData): Promise<StudioResult> {
  const failed = (message: string) => ({ ok: false, message });
  const ctx = await commentaryContext(route), note = idOf(input.get("reply")), op = String(input.get("op") ?? "");
  const choice = ({ "accept-suggestion": "accept", "decline-suggestion": "decline", "withdraw-suggestion": "withdraw" } as Record<string, string | undefined>)[op];
  if (!choice || !note || !await getIntro(ctx, id)) return failed("That suggestion is no longer available.");
  const { error } = await ctx.supabase.rpc("settle_article_suggestion", { p_project: ctx.project.id, p_article: id, p_note: note, p_choice: choice, p_seen: choice === "accept" ? String(input.get("seen") ?? "") : null }).retry(false);
  if (error?.code === "40001") return failed("The article changed since this was shown. Reload to see it as it is now.");
  if (error?.code === "55000") return failed("This suggestion was already decided or withdrawn. Reload to see the result.");
  if (error?.code === "42501") return failed("Only a project editor can decide.");
  if (error?.message === "Article character limit exceeded") return failed("This is longer than your article limit allows, so it cannot be accepted.");
  if (error) return failed("The suggestion could not be updated. Try again.");
  revalidatePath(introHref(route, id));
  revalidatePath(commentaryHref(route));
  revalidatePath(projectArticlesHref(route.slug));
  return { ok: true, message: choice === "accept" ? "Edit accepted." : choice === "decline" ? "Suggestion declined." : "Suggestion withdrawn." };
}

const TAGS_NOT_SAVED = "Article saved, but its tags were not. Add them again.";

function idOf(value: FormDataEntryValue | null) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export async function saveIntro(route: CommentaryRoute, existing: number | null, key:string, input: FormData): Promise<{ error?: string; href?: string; warning?: string }> {
  const ctx = await commentaryContext(route);
  if (!ctx.canEdit) return { error: "Only project editors can change articles." };
  const title = String(input.get("title") ?? "").trim();
  if (!title || title.length > 200) return { error: "Enter a title of 1–200 characters." };
  const hideTitle = input.get("hideTitle") === "on";
  const tags = submittedTags(input.get("tags"));
  if (tags === undefined) return { error: "Check the tags and try again." };
  let parsed = inspectIntroDocument(String(input.get("document") ?? ""));
  const tabs=await resolveIntroTabs(ctx);
  const scope=choicesFor(tabs).find(choice=>choice.key===key);
  const prior=existing?await getIntro(ctx,existing,tabs):null;
  if(!scope || (existing&&!prior))return {error:"This article is not available."};
  const revision=String(input.get("articleRevision")??"");
  if(prior&&(!revision||revision!==prior.article.updated_at))return {error:"This article changed elsewhere. Your draft is still here. Copy your changes before reopening the latest version."};
  if(parsed.ok){
    const wrong=await refreshArticleReferences(ctx.supabase,ctx.project.id,parsed.document,"article");
    if(wrong)return {error:wrong};
    parsed=inspectIntroDocument(JSON.stringify(parsed.document));
  }
  const plan=await loadArticleLimit(ctx.supabase,ctx.project.id),oldCount=prior?articleCharacterCount(prior.article.body):0;
  if(!parsed.ok){
    if(parsed.reason==="length")return {error:articleLengthError(plan,oldCount)};
    if(parsed.reason==="payload")return {error:"The article document is too large with its formatting or footnotes. Your draft is still here."};
    return {error:parsed.reason==="empty"?"Enter article text.":"Check the article formatting or footnotes. Your draft is still here."};
  }
  if(parsed.count>Math.min(PRO_ARTICLE_LIMIT,effectiveArticleLimit(plan,oldCount)))return {error:articleLengthError(plan,oldCount)};
  const table = ctx.supabase.from("chapter_intro_articles");
  const values = { title, body: parsed.body, body_doc: parsed.document };
  const listing=existing?null:await introList(ctx.supabase,ctx.project.id,tabs);
  if(listing?.error)return {error:"Article order could not be read."};
  const order=(listing?.data??[]).filter(a=>!a.at_end && a.scope===scope.kind && a.book_id===scope.book_id && a.chapter_id===scope.chapter_id && a.section_id===scope.section_id);
  const position=(order.at(-1)?.position??-1)+1;
  const write = (withVisibility: boolean) => {
    const saved = withVisibility ? { ...values, hide_title: hideTitle } : values;
    return existing
      ? table.update(saved).eq("project_id", ctx.project.id).eq("id", existing).eq("updated_at",revision).select("id").maybeSingle()
      : table.insert({ ...saved, project_id:ctx.project.id,scope:scope.kind,book_id:scope.book_id,chapter_id:scope.chapter_id,section_id:scope.section_id,position }).select("id").single();
  };
  let row = await write(true);
  if (["42703", "PGRST204"].includes(row.error?.code ?? "")) {
    if (hideTitle) return { error: "Hiding article titles isn’t available in this workspace yet." };
    row = await write(false);
  }
  if(row.error?.code==="22023"&&row.error.message==="Article character limit exceeded"){
    const counts=/^(20000|50000|150000):(\d+)$/.exec(row.error.details??"");
    return {error:counts?articleLengthError(Number(counts[1]),Number(counts[2])):"Your current article limit changed. Your draft is still here."};
  }
  if(!row.error&&!row.data&&existing)return {error:"This article changed elsewhere. Your draft is still here. Copy your changes before reopening the latest version."};
  if (row.error || !row.data) return { error: "The article could not be saved. Your draft is still here." };
  const tagged = await saveEntryTags(ctx.supabase, "article", row.data.id, tags);
  revalidatePath(commentaryHref(route));
  revalidatePath(introHref(route, row.data.id));
  revalidatePath(projectArticlesHref(route.slug));
  return { href: introHref(route, row.data.id), ...(tagged ? {} : { warning: TAGS_NOT_SAVED }) };
}

export async function deleteIntro(route: CommentaryRoute, id: number) {
  const ctx = await commentaryContext(route);
  if (!ctx.canEdit) return { error: "Only project editors can delete articles." };
  const loaded=await getIntro(ctx,id);
  if(!loaded)return {error:"This article is not available."};
  const result = await ctx.supabase.from("chapter_intro_articles").delete().eq("id", id)
    .eq("project_id", ctx.project.id).select("id").maybeSingle();
  if (result.error || !result.data) return { error: "The article could not be deleted." };
  revalidatePath(commentaryHref(route));
  revalidatePath(projectArticlesHref(route.slug));
  return { href:introsBack(route,loaded.choice.key) };
}

export async function addIntroNote(route: CommentaryRoute, id: number, input: FormData) {
  const ctx = await commentaryContext(route);
  if (!ctx.access.allows("add_replies")) return { error: "You do not have access to add a note or reply." };
  const article = await getIntro(ctx, id);
  if (!article) return { error: "This article is unavailable." };
  const body = String(input.get("body") ?? "").trim();
  const quote = String(input.get("quote") ?? "").trim();
  const parent = idOf(input.get("parent"));
  if (!body || body.length > 4000 || quote.length > 400 || (quote && parent) || (input.has("parent") && !parent)) return { error: "Check your note and try again." };
  let mentionTargets:ReturnType<typeof parseMentionTargets>|undefined;
  if(input.has("mentionTargets")){
    const raw=String(input.get("mentionTargets")??"");
    try{mentionTargets=raw.length<=4000?parseMentionTargets(JSON.parse(raw)):null;}catch{mentionTargets=null;}
    if(!mentionTargets||mentionsInBody(body,mentionTargets).length!==mentionTargets.length||mentionTargets.some(target=>target.user_id===ctx.user.id))return {error:"Choose tagged project members again."};
    if(mentionTargets.length&&(!parent||!await articleMentionsAvailable(ctx.supabase)))return {error:"Tagged replies are not available. Your draft is still here."};
  }
  if (parent) {
    const rootOnly=()=>ctx.supabase.from("chapter_intro_notes").select("id")
      .eq("article_id", id).eq("id", parent).is("parent_id", null).maybeSingle();
    if(await nestedRepliesAvailable(ctx.supabase)){
      const result=await ctx.supabase.from("chapter_intro_notes").select("id,thread_root_id").eq("article_id",id).eq("id",parent).maybeSingle();
      if(result.error&&["42703","PGRST204"].includes(result.error.code)){
        const root=await rootOnly();if(root.error||!root.data)return {error:"That note is no longer available."};
      }else if(result.error||!result.data)return {error:"That note is no longer available."};
    }else{
      const root=await rootOnly();if(root.error||!root.data)return {error:"That note is no longer available."};
    }
  }
  const result = await ctx.supabase.from("chapter_intro_notes")
    .insert({ article_id: id, parent_id: parent, quote: quote || null, body, ...(mentionTargets?.length?{mention_targets:mentionTargets}:{}) });
  if(result.error?.message==="This reply is resolved")return {error:"That reply is resolved. Mark it as unresolved to reply."};
  if(result.error&&mentionTargets?.length&&["22023","42501","55000","42703","PGRST204"].includes(result.error.code))return {error:"Choose available tagged project members and reply target again. Your draft is still here."};
  if(parent&&result.error?.code==="42501")return {error:"This reply is unavailable. Your draft is still here."};
  if (result.error) return { error: parent&&result.error.code==="22023"?"That reply target is no longer available. Choose another note.":"Your note could not be saved." };
  revalidatePath(introHref(route, id));
  return { href: introHref(route, id) };
}


export async function moveIntro(route:CommentaryRoute,id:number,delta:-1|1|null,target:number|null) {
  const ctx=await commentaryContext(route);
  if(!ctx.canEdit || !(await getIntro(ctx,id)))return {error:"Only project editors can reorder articles."};
  const result=await ctx.supabase.rpc("move_intro_article",{p_id:id,p_step:delta,p_target:target});
  if(result.error)return {error:"The article could not be moved."};
  revalidatePath(commentaryHref(route));
  return {};
}


/** Puts an article before or after its project, book, chapter or portion (#220). */
export async function placeIntro(route:CommentaryRoute,id:number,atEnd:boolean) {
  const ctx=await commentaryContext(route);
  if(!ctx.canEdit || !(await getIntro(ctx,id)))return {error:"Only project editors can move articles."};
  const result=await ctx.supabase.rpc("place_intro_article",{p_id:id,p_at_end:atEnd===true});
  if(result.error||result.data!==true)return {error:"The article could not be moved."};
  revalidatePath(commentaryHref(route));revalidatePath(projectArticlesHref(route.slug));
  return {};
}

export async function saveManagerIntro(route:CommentaryRoute,existing:number|null,key:string,input:FormData) {
  const result=await saveIntro(route,existing,key,input);
  const match=result.href?.match(/\/introductions\/([1-9]\d*)$/);
  const id=match?Number(match[1]):null;
  return result.href?{...result,href:projectArticlesHref(route.slug,id??undefined)}:result;
}
export async function deleteManagerIntro(route:CommentaryRoute,id:number) {
  const result=await deleteIntro(route,id);
  return result.href?{href:projectArticlesHref(route.slug)}:result;
}

/** The column-specific RLS checks the original discussion author or admin. */
export async function resolveIntroNote(route:CommentaryRoute,id:number,input:FormData) {
 const ctx=await commentaryContext(route),note=idOf(input.get("note")),mode=input.get("resolution");
 if(!note||(mode!=="resolve"&&mode!=="reopen")||!await replyBranchesAvailable(ctx.supabase)||!await getIntro(ctx,id))return {error:"That reply is unavailable."};
 const {data,error}=await ctx.supabase.from("chapter_intro_notes").update({resolved_at:mode==="resolve"?new Date().toISOString():null})
  .eq("article_id",id).eq("id",note).select("id").maybeSingle();
 if(error||!data)return {error:"You don’t have access to change this reply’s resolution."};
 revalidatePath(introHref(route,id));revalidatePath("/review");
 return {};
}
