import { type IntroductionKind } from "./introduction-scope";
export type ManagerScope = IntroductionKind;
export type ManagerArticle = {id:number; title:string|null; scope:ManagerScope; book_id:number|null; chapter_id:number|null; section_id:number|null; position:number; /** Missing where placement is not installed. */ at_end?:boolean|null;
  chapters:{number:number;book_id:number}|null;sections:{title:string;range_start:string;kind:string}|null};
export type ManagerBook={id:number;slug:string;title:string;osis_code:string};
export function projectArticlesHref(slug:string,id?:number) {
  const root=`/projects/${encodeURIComponent(slug)}/articles`;
  return id && Number.isSafeInteger(id) && id>0 ? `${root}?article=${id}` : root;
}
export function managerArticleId(value:unknown):number|null{
  if(typeof value!=="string"||!/^[1-9]\d*$/.test(value))return null;
  const id=Number(value);return Number.isSafeInteger(id)?id:null;
}
export function articleScopeLabel(article:ManagerArticle,books:Map<number,ManagerBook>):string {
  if(article.scope==="project")return "Project";
  if(article.scope==="book")return books.get(article.book_id??0)?.title ?? "Book";
  if(article.scope==="chapter") {
    const book=books.get(article.chapters?.book_id??0);
    return book && article.chapters ? `${book.title} ${article.chapters.number}` : "Chapter";
  }
  return article.sections?.kind==="parashah" ? article.sections.title : "Portion";
}

/** Articles that are ordered together: the same place, and the same end of it. */
export const articlePeers=(articles:ManagerArticle[],of:ManagerArticle)=>articles.filter(a=>a.scope===of.scope&&a.book_id===of.book_id&&a.chapter_id===of.chapter_id&&a.section_id===of.section_id&&!!a.at_end===!!of.at_end);

export type MoveTarget =
  | {scope:"project"}
  | {scope:"book"; book:string}
  | {scope:"chapter"; book:string; chapter:number}
  | {scope:"parashah"; section:number};

export function parseArticleMove(input:FormData):MoveTarget|null {
  const scope=input.get("scope");
  if(scope==="project")return {scope};
  if(scope==="parashah"){
    const section=managerArticleId(input.get("section"));
    return section?{scope,section}:null;
  }
  const book=input.get("book");
  if(typeof book!=="string"||book.length>64||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(book))return null;
  if(scope==="book")return {scope,book};
  if(scope==="chapter"){
    const chapter=managerArticleId(input.get("chapter"));
    return chapter&&chapter<=999?{scope,book,chapter}:null;
  }
  return null;
}
