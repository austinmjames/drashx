import { renderedWords } from "./rendered-words";
import { compactLexiconGloss } from "./short-lexicon-gloss";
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
  // An explicit null means a source has no suitable concise sense.
  // Older payloads may already carry a brief dictionary sense.
  const label=token?.interlinearGloss;
  const gloss=label===undefined ? compactLexiconGloss(token?.gloss) : typeof label==="string"&&label.trim()&&[...label].length<=160 ? label : null;
  return {position,surface,gloss};
 });
}

const validScope=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function interlinearPreferenceKey(project:string|null|undefined,book:string):string|null{
 if(typeof book!=="string"||book.length>120||!validScope.test(book)||project!=null&&(typeof project!=="string"||project.length>150||!validScope.test(project)))return null;
 return "drashx:interlinear:"+(project==null?"public":"project:"+project)+":"+book;
}
export const interlinearEligible=(lang:string)=>/^(?:he|hbo|grc)(?:-|$)/i.test(lang);
