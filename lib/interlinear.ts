import { renderedWords } from "./rendered-words";
import type { LexiconToken } from "./lexicon-types";

export type InterlinearWord={position:number;surface:string;gloss:string|null};
/** The stored token surface is the exact reader word, including punctuation
 * and maqaf. Never transfer a gloss to another edition or a shifted word. */
export function alignInterlinear(original:string,tokens:unknown):InterlinearWord[]|null{
 const words=renderedWords(original);
 if(!words.length||words.length>200||!Array.isArray(tokens)||tokens.length!==words.length)return null;
 const positions=new Map<number,LexiconToken>();
 for(const token of tokens){
  if(!token||typeof token!=="object"||!Number.isSafeInteger(token.position)||token.position<0||token.position>=words.length||
   positions.has(token.position)||typeof token.surface!=="string"||
   token.surface.normalize("NFC")!==words[token.position].normalize("NFC"))return null;
  positions.set(token.position,token);
 }
 return words.map((surface,position)=>{
  const raw=positions.get(position)?.gloss;
  const gloss=typeof raw==="string"?raw.replace(/\s+/gu," ").trim():"";
  if(!gloss)return {position,surface,gloss:null};
  const parts=Array.from(new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(gloss),item=>item.segment);
  return {position,surface,gloss:parts.length>54?parts.slice(0,53).join("")+"…":gloss};
 });
}

const validScope=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function interlinearPreferenceKey(project:string|null|undefined,book:string):string|null{
 if(typeof book!=="string"||book.length>120||!validScope.test(book)||project!=null&&(typeof project!=="string"||project.length>150||!validScope.test(project)))return null;
 return "drashx:interlinear:"+(project==null?"public":"project:"+project)+":"+book;
}
export const interlinearEligible=(lang:string)=>/^(?:he|hbo|grc)(?:-|$)/i.test(lang);
