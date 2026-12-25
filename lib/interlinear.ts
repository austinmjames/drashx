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
  const token=positions.get(position);
  // Older cached token payloads may lack commonGloss. Only use a complete,
  // already-short lexical label; never slice dictionary prose.
  const compact=(raw:unknown)=>{
   const gloss=typeof raw==="string"?raw.replace(/\s+/gu," ").trim():"";
   return gloss.length<=30&&gloss.split(" ").length<=4&&/^[A-Za-z][A-Za-z'’ -]*$/u.test(gloss)?gloss:null;
  };
  const gloss=compact(token?.commonGloss)??(token?.commonGloss===undefined?compact(token?.gloss):null);
  return {position,surface,gloss};
 });
}

const validScope=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function interlinearPreferenceKey(project:string|null|undefined,book:string):string|null{
 if(typeof book!=="string"||book.length>120||!validScope.test(book)||project!=null&&(typeof project!=="string"||project.length>150||!validScope.test(project)))return null;
 return "drashx:interlinear:"+(project==null?"public":"project:"+project)+":"+book;
}
export const interlinearEligible=(lang:string)=>/^(?:he|hbo|grc)(?:-|$)/i.test(lang);
