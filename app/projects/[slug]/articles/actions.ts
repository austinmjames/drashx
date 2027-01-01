"use server";
import { revalidatePath } from "next/cache";
import { findCatalogBook } from "@/lib/scripture";
import { projectArticlesHref, parseArticleMove } from "@/lib/article-manager";
import { managerContext } from "./manager-data";

export async function changeManagedArticle(slug:string,id:number,kind:"delete"|"up"|"down"|"start"|"end") {
  if(!Number.isSafeInteger(id)||id<1||!["delete","up","down","start","end"].includes(kind))return {error:"Unknown article action."};
  const ctx=await managerContext(slug);
  if(!ctx.canEdit)return {error:"Only project editors can change articles."};
  const article=await ctx.supabase.from("chapter_intro_articles").select("id").eq("project_id",ctx.project.id).eq("id",id).maybeSingle();
  if(article.error||!article.data)return {error:"This article is not available."};
  if(kind==="delete") {
    const result=await ctx.supabase.from("chapter_intro_articles").delete().eq("project_id",ctx.project.id).eq("id",id).select("id").maybeSingle();
    if(result.error||!result.data)return {error:"The article could not be deleted."};
  } else if(kind==="start"||kind==="end") {
    const result=await ctx.supabase.rpc("place_intro_article",{p_id:id,p_at_end:kind==="end"});
    if(result.error||result.data!==true)return {error:"The article could not be moved."};
  } else {
    const result=await ctx.supabase.rpc("move_intro_article",{p_id:id,p_step:kind==="up"?-1:1,p_target:null});
    if(result.error)return {error:"The article could not be moved."};
  }
  revalidatePath(projectArticlesHref(slug));
  revalidatePath(`/projects/${encodeURIComponent(slug)}/commentary/[book]/[chapter]`,"page");
  return {href:projectArticlesHref(slug,kind==="delete"?undefined:id)};
}

export async function relocateManagedArticle(slug:string,id:number,input:FormData) {
  if(!Number.isSafeInteger(id)||id<1)return {error:"Unknown article."};
  const target=parseArticleMove(input);
  if(!target)return {error:"Choose a valid article location."};
  const ctx=await managerContext(slug);
  if(!ctx.canEdit)return {error:"Only project editors can change article locations."};
  const own=await ctx.supabase.from("chapter_intro_articles").select("id").eq("project_id",ctx.project.id).eq("id",id).maybeSingle();
  if(own.error||!own.data)return {error:"This article is unavailable."};
  let book:number|null=null,chapter:number|null=null,section:number|null=null;
  if(target.scope==="book"||target.scope==="chapter"){
    const catalog=findCatalogBook(target.book);
    if(!catalog||catalog.slug!==target.book)return {error:"Choose an available book."};
    const stored=await ctx.supabase.from("books").select("id").eq("osis_code",catalog.osis).maybeSingle();
    if(stored.error||!stored.data)return {error:"That book is not available yet."};
    if(target.scope==="book")book=stored.data.id;
    else {
      if(!catalog.chapters.includes(target.chapter))return {error:"Choose an available chapter."};
      const found=await ctx.supabase.from("chapters").select("id").eq("book_id",stored.data.id).eq("number",target.chapter).maybeSingle();
      if(found.error||!found.data)return {error:"That chapter is not available yet."};
      chapter=found.data.id;
    }
  }else if(target.scope==="parashah"){
    const found=await ctx.supabase.from("sections").select("id").eq("id",target.section).eq("kind","parashah").maybeSingle();
    if(found.error||!found.data)return {error:"Choose an available portion."};
    section=found.data.id;
  }
  const result=await ctx.supabase.rpc("relocate_intro_article",{p_project:ctx.project.id,p_id:id,p_scope:target.scope,p_book:book,p_chapter:chapter,p_section:section});
  if(result.error)return {error:result.error.code==="PGRST202"?"Changing article locations is not available yet.":result.error.code==="40001"?"The article location changed. Reload and try again.":"The article could not be moved."};
  revalidatePath(projectArticlesHref(slug));
  revalidatePath(`/projects/${encodeURIComponent(slug)}/commentary/[book]/[chapter]`,"page");
  return {href:projectArticlesHref(slug,id)};
}
