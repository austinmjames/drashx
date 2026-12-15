import { PARASHOT } from "@/data/parashot";

export type IntroductionKind = "project" | "book" | "chapter" | "parashah";
export type ScopeChoice = { key:string; kind:IntroductionKind; label:string; book_id:number|null; chapter_id:number|null; section_id:number|null };
export type IntroductionTab = { kind:IntroductionKind; label:string; shortLabel:string; choices:ScopeChoice[] };
export const torahBooks = new Set(["Gen","Exod","Lev","Num","Deut"]);

export function introductionTabs(osis:string, title:string, book:number, chapter:number, portions: {id:number; title:string}[]): IntroductionTab[] {
  const choice=(kind:IntroductionKind,label:string,id:number|null=null):ScopeChoice => ({
    key:kind==="parashah"?`parashah-${id}`:kind,kind,label,book_id:kind==="book"?id:null,chapter_id:kind==="chapter"?id:null,section_id:kind==="parashah"?id:null,
  });
  return [
    {kind:"project",label:"Project",shortLabel:"Project",choices:[choice("project","Project")]},
    {kind:"book",label:title,shortLabel:"Book",choices:[choice("book",title,book)]},
    {kind:"chapter",label:"Chapter",shortLabel:"Chapter",choices:[choice("chapter","Chapter",chapter)]},
    ...(torahBooks.has(osis)?[{kind:"parashah" as const,label:"Parshah",shortLabel:"Parshah",choices:portions.map(p=>choice("parashah",p.title,p.id))}]:[]),
  ];
}


export function parshahNames(osis:string,chapter:number) {
  if(!torahBooks.has(osis))return [];
  return PARASHOT.filter(portion=>{
    const [first,start]=portion.start.split(".");
    const [last,end]=portion.end.split(".");
    return first===osis && last===osis && chapter>=Number(start) && chapter<=Number(end);
  }).map(portion=>portion.title);
}
