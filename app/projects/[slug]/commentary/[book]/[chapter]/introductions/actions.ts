"use server";

import { nestedRepliesAvailable, articleMentionsAvailable } from "@/lib/reply-thread-feature";
import { parseMentionTargets, mentionsInBody } from "@/lib/personal-review";
import { projectArticlesHref } from "@/lib/article-manager";
import { revalidatePath } from "next/cache";
import { normalizeIntroDocument } from "@/lib/chapter-intro-document";
import { commentaryContext, commentaryHref, type CommentaryRoute } from "../context";
import { introHref, introsBack, getIntro, resolveIntroTabs, choicesFor, introList } from "./data";

function idOf(value: FormDataEntryValue | null) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export async function saveIntro(route: CommentaryRoute, existing: number | null, key:string, input: FormData) {
  const ctx = await commentaryContext(route);
  if (!ctx.canEdit) return { error: "Only project editors can change articles." };
  const title = String(input.get("title") ?? "").trim();
  if (!title || title.length > 200) return { error: "Enter a title of 1–200 characters." };
  const hideTitle = input.get("hideTitle") === "on";
  const parsed = normalizeIntroDocument(String(input.get("document") ?? ""));
  if (!parsed) return { error: "Enter article text up to 20,000 characters." };
  const tabs=await resolveIntroTabs(ctx);
  const scope=choicesFor(tabs).find(choice=>choice.key===key);
  if(!scope || (existing && !(await getIntro(ctx,existing,tabs))))return {error:"This article is not available."};
  const table = ctx.supabase.from("chapter_intro_articles");
  const values = { title, body: parsed.body, body_doc: parsed.document };
  const listing=existing?null:await introList(ctx.supabase,ctx.project.id,tabs);
  if(listing?.error)return {error:"Article order could not be read."};
  const order=(listing?.data??[]).filter(a=>a.scope===scope.kind && a.book_id===scope.book_id && a.chapter_id===scope.chapter_id && a.section_id===scope.section_id);
  const position=(order.at(-1)?.position??-1)+1;
  const write = (withVisibility: boolean) => {
    const saved = withVisibility ? { ...values, hide_title: hideTitle } : values;
    return existing
      ? table.update(saved).eq("project_id", ctx.project.id).eq("id", existing).select("id").maybeSingle()
      : table.insert({ ...saved, project_id:ctx.project.id,scope:scope.kind,book_id:scope.book_id,chapter_id:scope.chapter_id,section_id:scope.section_id,position }).select("id").single();
  };
  let row = await write(true);
  if (["42703", "PGRST204"].includes(row.error?.code ?? "")) {
    if (hideTitle) return { error: "Hiding article titles isn’t available in this workspace yet." };
    row = await write(false);
  }
  if (row.error || !row.data) return { error: "The article could not be saved." };
  revalidatePath(commentaryHref(route));
  revalidatePath(introHref(route, row.data.id));
  revalidatePath(projectArticlesHref(route.slug));
  return { href: introHref(route, row.data.id) };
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


export async function saveManagerIntro(route:CommentaryRoute,existing:number|null,key:string,input:FormData) {
  const result=await saveIntro(route,existing,key,input);
  const match=result.href?.match(/\/introductions\/([1-9]\d*)$/);
  const id=match?Number(match[1]):null;
  return result.href?{href:projectArticlesHref(route.slug,id??undefined)}:result;
}
export async function deleteManagerIntro(route:CommentaryRoute,id:number) {
  const result=await deleteIntro(route,id);
  return result.href?{href:projectArticlesHref(route.slug)}:result;
}
