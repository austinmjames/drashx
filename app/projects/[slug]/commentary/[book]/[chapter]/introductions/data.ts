import "server-only";
import type { IntroNode } from "@/lib/chapter-intro-document";
import { introductionTabs, parshahNames, type IntroductionTab, type ScopeChoice, type IntroductionKind } from "@/lib/introduction-scope";
import { commentaryContext, commentaryHref, type CommentaryRoute } from "../context";

export const introHref = (route: CommentaryRoute, id: number | "new", scope = "chapter") =>
  commentaryHref(route) + "/introductions/" + id + (id === "new" ? "?scope=" + encodeURIComponent(scope) : "");
export const introsBack = (route:CommentaryRoute, key:string) => commentaryHref(route) + "?intro=" + encodeURIComponent(key) + "#introductions-" + encodeURIComponent(route.book+"-"+route.chapter);
export type Position = { scope:IntroductionKind; book_id:number|null; chapter_id:number|null; section_id:number|null; position:number };
export type Article = { id:number; title:string|null; body:string; body_doc:IntroNode|null; updated_at:string; hide_title?:boolean } & Position;
export type IntroEntry = { id:number; title:string|null; body:string; at_end?:boolean|null } & Position;
export type Note = { id:number; parent_id:number|null; author_id:string|null; quote:string|null; body:string; created_at:string; thread_root_id?:number|null; resolved_at?:string|null; mention_targets?:unknown };
type Ctx = Awaited<ReturnType<typeof commentaryContext>>;
type DB = Ctx["supabase"];

export const fitsScope=(row:Position, choice:ScopeChoice)=> row.scope===choice.kind &&
  row.chapter_id===choice.chapter_id && row.book_id===choice.book_id && row.section_id===choice.section_id;
export const choicesFor=(tabs:IntroductionTab[])=>tabs.flatMap(tab=>tab.choices);

export async function resolveIntroTabs(ctx:Ctx) {
  let portions:{id:number;title:string}[]=[];
  const names=parshahNames(ctx.catalog.osis,ctx.number);
  if(names.length) {
      const match=await ctx.supabase.from("sections").select("id,title").eq("kind","parashah").eq("work_id",ctx.book.work_id).in("title",names);
      portions=(match.data??[]).sort((a,b)=>names.indexOf(a.title)-names.indexOf(b.title));
  }
  return introductionTabs(ctx.catalog.osis,ctx.catalog.title,ctx.book.id,ctx.chapter.id,portions);
}

export async function introList(db:DB, project:number, tabs:IntroductionTab[]) {
  const targets=choicesFor(tabs);
  const read=(placement:string)=>db.from("chapter_intro_articles").select("id,title,body,scope,book_id,chapter_id,section_id,position"+placement)
    .eq("project_id",project).or(targets.map(({kind,book_id,chapter_id,section_id})=>
      kind==="project"?"scope.eq.project":
        kind==="book"?`and(scope.eq.book,book_id.eq.${book_id})`:
        kind==="chapter"?`and(scope.eq.chapter,chapter_id.eq.${chapter_id})`:
        `and(scope.eq.parashah,section_id.eq.${section_id})`).join(","))
    .order("position").order("id").returns<IntroEntry[]>();
  const result=await read(",at_end");
  return ["42703","PGRST204"].includes(result.error?.code??"")?read(""):result;
}

export async function getIntro(ctx:Ctx, id:number, tabs?:IntroductionTab[]) {
  const fields = "id,title,body,body_doc,scope,book_id,chapter_id,section_id,position,updated_at";
  const query = (columns: string) => ctx.supabase.from("chapter_intro_articles").select(columns)
    .eq("id",id).eq("project_id",ctx.project.id).maybeSingle().returns<Article|null>();
  let article = await query(fields + ",hide_title");
  if (["42703", "PGRST204"].includes(article.error?.code ?? "")) article = await query(fields);
  if(article.error||!article.data)return null;
  const row=article.data;
  const choice=choicesFor(tabs??await resolveIntroTabs(ctx)).find(candidate=>fitsScope(row,candidate));
  return choice?{ article:row,choice }:null;
}
export function legacyIntroFallback(code?:string) {
  return ["42P01","42703","PGRST204","PGRST205"].includes(code??"");
}
