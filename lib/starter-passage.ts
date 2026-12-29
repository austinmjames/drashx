import {parseReference,searchReferences} from "@/lib/references";

export type StarterBook={slug:string;title:string;work:string;chapters:readonly number[]};
export type StarterChoice={book:StarterBook;chapter?:number};
export function starterChoices(books:readonly StarterBook[],input:string):StarterChoice[]{
 const query=input.trim().slice(0,120);
 if(!query)return books.map(book=>({book}));
 const exact=parseReference(query);
 const exactBook=exact&&books.find(b=>b.slug===exact.slug);
 if(exactBook&&exact?.chapter!=null){
  return exactBook.chapters.includes(exact.chapter)?[{book:exactBook,chapter:exact.chapter}]:[];
 }
 const matches=searchReferences(query,16);
 const known=new Set(matches.map(b=>b.slug));
 const folded=query.normalize("NFKC").toLocaleLowerCase("en");
 const candidates=[...books.filter(b=>known.has(b.slug)),...books.filter(b=>!known.has(b.slug)&&b.title.normalize("NFKC").toLocaleLowerCase("en").includes(folded))];
 return candidates.slice(0,24).map(book=>({book,chapter:book.chapters.length===1?book.chapters[0]:undefined}));
}
export function starterLabel(book:StarterBook,chapter:number){
 return book.work==="quran"?book.title:book.title+" "+chapter;
}
