import "server-only";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { loadProjectMembership } from "@/lib/project-membership";
import { projectAccessFor } from "@/lib/project-access";
import { findCatalogBook } from "@/lib/scripture";
import { projectArticlesHref, type ManagerArticle, type ManagerBook } from "@/lib/article-manager";
import { introHref } from "../commentary/[book]/[chapter]/introductions/data";

/** Runs a query with the placement column, or without it where that is not installed (#220). */
export async function withPlacement<T extends {error:{code?:string}|null}>(run:(placement:string)=>PromiseLike<T>):Promise<T>{
  const result=await run(",at_end");
  return ["42703","PGRST204"].includes(result.error?.code??"")?run(""):result;
}
const fields="id,title,scope,book_id,chapter_id,section_id,position,chapters(number,book_id),sections(title,range_start,kind)";
export async function managerContext(slug:string) {
  const {supabase,user}=await currentUser();
  if(!supabase||!user)redirect("/login?next="+encodeURIComponent(projectArticlesHref(slug)));
  const result=await supabase.from("projects").select("id,title").eq("slug",slug).maybeSingle();
  if(result.error||!result.data)notFound();
  const {membership}=await loadProjectMembership(supabase,result.data.id,user.id);
  if(!membership)notFound();
  return {supabase,project:result.data,canEdit:projectAccessFor(membership).canEditProject};
}
type Context=Awaited<ReturnType<typeof managerContext>>;
export async function managerList(ctx:Context) {
  const articles:ManagerArticle[]=[];
  for(let from=0;;from+=200) {
    const result=await withPlacement(placement=>ctx.supabase.from("chapter_intro_articles").select(fields+placement).eq("project_id",ctx.project.id)
      .order("scope").order("position").order("id").range(from,from+199).returns<ManagerArticle[]>());
    if(result.error)return null;
    const rows=result.data??[]; articles.push(...rows);
    if(rows.length<200)break;
  }
  const ids=[...new Set(articles.flatMap(a=>[a.book_id,a.chapters?.book_id]).filter((id):id is number=>typeof id==="number"))];
  const books=new Map<number,ManagerBook>();
  // Public catalog metadata only, limited to the books present in this project's articles.
  for(let i=0;i<ids.length;i+=100) {
    const result=await ctx.supabase.from("books").select("id,slug,title,osis_code").in("id",ids.slice(i,i+100)).returns<ManagerBook[]>();
    if(result.error)return null;
    for(const book of result.data??[])books.set(book.id,book);
  }
  const rank={project:0,book:1,chapter:2,parashah:3};
  articles.sort((a,b)=>rank[a.scope]-rank[b.scope] ||
    (a.book_id??a.chapters?.book_id??a.section_id??0)-(b.book_id??b.chapters?.book_id??b.section_id??0) ||
    (a.chapters?.number??0)-(b.chapters?.number??0) || Number(!!a.at_end)-Number(!!b.at_end) || a.position-b.position || a.id-b.id);
  return {articles,books};
}
export function managerEditorHref(slug:string,article:ManagerArticle,books:Map<number,ManagerBook>) {
  let book="genesis", chapter=1;
  if(article.scope==="book"){
    const catalog=findCatalogBook(books.get(article.book_id??0)?.slug??"");
    if(!catalog||!catalog.chapters.length)return null;
    book=catalog.slug;chapter=catalog.chapters[0];
  }else if(article.scope==="chapter"){
    const catalog=findCatalogBook(books.get(article.chapters?.book_id??0)?.slug??"");
    if(!catalog||!article.chapters||!catalog.chapters.includes(article.chapters.number))return null;
    book=catalog.slug;chapter=article.chapters.number;
  }else if(article.scope==="parashah"){
    if(article.sections?.kind!=="parashah")return null;
    const [osis,ch]=article.sections.range_start.split(".");
    const catalog=findCatalogBook(osis);
    if(!catalog||!catalog.chapters.includes(Number(ch)))return null;
    book=catalog.slug;chapter=Number(ch);
  }else if(article.scope!=="project")return null;
  return introHref({slug,book,chapter:String(chapter)},article.id)+"?mode=edit&from=manager";
}

/** Resolve the current authorized article location, not a stale verse from an old notification. */
export async function managerDiscussionHref(ctx:Context,slug:string,id:number){
 const result=await ctx.supabase.from("chapter_intro_articles").select(fields).eq("project_id",ctx.project.id).eq("id",id).maybeSingle().returns<ManagerArticle|null>();
 if(result.error||!result.data)return null;
 const row=result.data,bookId=row.book_id??row.chapters?.book_id;
 const books=new Map<number,ManagerBook>();
 if(bookId){const b=await ctx.supabase.from("books").select("id,slug,title,osis_code").eq("id",bookId).maybeSingle().returns<ManagerBook|null>();if(b.error||!b.data)return null;books.set(bookId,b.data);}
 const editor=managerEditorHref(slug,row,books);if(!editor)return null;
 const path=new URL(editor,"https://drashx.com");path.search="";return path.pathname;
}
