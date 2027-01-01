import {ARTICLE_DOCUMENT_BYTES} from "./article-length";
import {isTagList} from "./entry-tags";
import {inspectIntroDraftDocument,type IntroNode} from "./chapter-intro-document";
import {articleDraftPrefix} from "./commentary-draft";
import type {ScopeChoice} from "./introduction-scope";
export type ArticleDraftScope={accountId:string;projectId:number;entryId:number|null;newTarget:string|null};
export type ArticleDraft={baseline:string;title:string;hideTitle:boolean;document:IntroNode;tags?:string[];possiblySubmitted?:boolean};
type DraftStorage=Pick<Storage,"getItem"|"setItem"|"removeItem">;
const maxBytes=ARTICLE_DOCUMENT_BYTES+4096,maxAge=24*60*60*1000;
const positive=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>0;
const bytes=(value:string)=>new TextEncoder().encode(value).byteLength;
export function articleNewTarget(choice:ScopeChoice):string|null{
 if(choice.kind==="project"&&choice.book_id===null&&choice.chapter_id===null&&choice.section_id===null)return "project";
 if(choice.kind==="book"&&positive(choice.book_id)&&choice.chapter_id===null&&choice.section_id===null)return `book-${choice.book_id}`;
 if(choice.kind==="chapter"&&positive(choice.chapter_id)&&choice.book_id===null&&choice.section_id===null)return `chapter-${choice.chapter_id}`;
 if(choice.kind==="parashah"&&positive(choice.section_id)&&choice.book_id===null&&choice.chapter_id===null)return `parashah-${choice.section_id}`;
 return null;
}
function validNewTarget(value:unknown):value is string{
 if(value==="project")return true;
 if(typeof value!=="string")return false;
 const match=/^(?:book|chapter|parashah)-([1-9]\d{0,15})$/.exec(value);
 return !!match&&positive(Number(match[1]));
}
function key(scope:ArticleDraftScope){
 if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(scope.accountId)||!positive(scope.projectId))return null;
 const target=scope.entryId===null&&validNewTarget(scope.newTarget)?`new:${scope.newTarget}`:positive(scope.entryId)&&scope.newTarget===null?`article:${scope.entryId}`:null;
 return target?`${articleDraftPrefix}${scope.accountId.toLowerCase()}:${scope.projectId}:${target}`:null;
}
function clean(value:unknown):ArticleDraft|null{
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const row=value as Record<string,unknown>;
 if(typeof row.baseline!=="string"||!row.baseline||row.baseline.length>128||/[\u0000-\u001f\u007f]/u.test(row.baseline)||typeof row.title!=="string"||row.title.length>200||typeof row.hideTitle!=="boolean")return null;
 try{
  const result=inspectIntroDraftDocument(JSON.stringify(row.document));
  return result.ok?{baseline:row.baseline,title:row.title,hideTitle:row.hideTitle,document:result.document,...(isTagList(row.tags)?{tags:row.tags}:{}),...(row.possiblySubmitted===true?{possiblySubmitted:true}:{})}:null;
 }catch{return null;}
}
export function keepArticleDraft(storage:DraftStorage,scope:ArticleDraftScope,value:ArticleDraft,now=Date.now()){
 const scoped=key(scope);if(!scoped||!Number.isFinite(now)||now<=0)return false;
 const draft=clean(value);if(!draft)return false;
 try{const encoded=JSON.stringify({updatedAt:now,draft});if(bytes(encoded)>maxBytes)return false;storage.setItem(scoped,encoded);return true;}catch{return false;}
}
export function discardArticleDraft(storage:DraftStorage,scope:ArticleDraftScope){const scoped=key(scope);if(scoped)try{storage.removeItem(scoped);}catch{/* failed storage cannot block editor */}}
export function recoverArticleDraft(storage:DraftStorage,scope:ArticleDraftScope,now=Date.now()):ArticleDraft|null{
 const scoped=key(scope);if(!scoped||!Number.isFinite(now))return null;
 try{const raw=storage.getItem(scoped);if(!raw)return null;if(bytes(raw)<=maxBytes){const stored=JSON.parse(raw);if(typeof stored?.updatedAt==="number"&&stored.updatedAt>0&&stored.updatedAt<=now&&now-stored.updatedAt<=maxAge){const draft=clean(stored.draft);if(draft)return draft;}}}catch{/* invalid storage never prevents opening a clean editor */}
 discardArticleDraft(storage,scope);return null;
}
