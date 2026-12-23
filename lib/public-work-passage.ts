import {findCatalogBook,publicReferenceVerse} from "@/lib/scripture";
import type {PublishedWork} from "./public-work-publication";

/** Resolve only canonical committed public text from the approved snapshot.
 * Never read project translations, manuscript rows, or neighboring notes. */
export function publicWorkPassage(work:Pick<PublishedWork,"kind"|"reference"|"book"|"chapter">){
 if(work.kind!=="commentary"||!work.book||!work.chapter)return null;
 const book=findCatalogBook(work.book);
 const match=work.reference.match(/\s(\d{1,3}):(\d{1,3})(?:[–-](\d{1,3}))?$/u);
 if(!book||book.slug!==work.book||!match||Number(match[1])!==work.chapter)return null;
 const start=Number(match[2]),end=match[3]?Number(match[3]):start;
 if(start<1||end<start||end>200)return null;
 const verses=Array.from({length:Math.min(12,end-start+1)},(_,i)=>publicReferenceVerse(book,work.chapter!,start+i)).filter(v=>v!==null);
 return verses.length?{book,verses,truncated:end-start+1>12,chapter:work.chapter,start,end}:null;
}
