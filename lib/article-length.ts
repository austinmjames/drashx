// Limits apply to the author editing the article, not the project owner.
export const LEGACY_ARTICLE_LIMIT=20_000;
export const FREE_ARTICLE_LIMIT=50_000;
export const PRO_ARTICLE_LIMIT=150_000;
export const ARTICLE_DOCUMENT_BYTES=2_000_000;
export function articleCharacterCount(value:string):number {
 let count=0;for(const _ of value.trim()){void _;count++;}return count;
}
export function decodeArticleLimit(value:unknown):number {
 return value===FREE_ARTICLE_LIMIT||value===PRO_ARTICLE_LIMIT?value:LEGACY_ARTICLE_LIMIT;
}
export const effectiveArticleLimit=(plan:number,oldCount:number)=>Math.max(plan,oldCount);
export const articleCountLabel=(count:number)=>count.toLocaleString("en-US");
export function articleLengthError(plan:number,oldCount:number){
 const limit=effectiveArticleLimit(plan,oldCount);
 return oldCount>plan
  ? "This saved article exceeds your current "+articleCountLabel(plan)+"-character limit. You can edit it without increasing its "+articleCountLabel(oldCount)+" characters. Your draft is still here."
  : "Your article can contain up to "+articleCountLabel(limit)+" characters. Your draft is still here.";
}
