import {normalizeStrongId} from "./strongs-lookup";
// Search folds derived from the already attributed lexical sources. Preserve
// original lemma and gloss for display; these keys never replace scripture.
export function foldStrongNative(value:string):string{
 return value.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/ς/g,"σ").replace(/[^\p{L}\p{N}]/gu,"");
}
export function foldStrongLatin(value:string):string{
 return value.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]/g,"");
}
export function foldStrongGloss(value:string):string{
 return value.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
}
export function strongNativeScript(value:string):boolean{
 return /[\p{Script=Hebrew}\p{Script=Greek}]/u.test(value);
}
export type StrongLexicalRecord=[id:string,lemma:string,gloss:string,transliteration:string,alias:string,details:string];
export type StrongLexicalForm=[native:string,romanization:string,ids:string[]];

export function normalizeStrongTextQuery(value:unknown):string|null{
 if(typeof value!=="string"||value.length>80||/[\p{Cc}\p{Cf}]/u.test(value))return null;
 const q=value.trim().replace(/\s+/gu," ");
 if(!q||normalizeStrongId(q)||/^[HG]\s*\d+$/i.test(q)||!/[\p{L}]/u.test(q))return null;
 return q;
}
