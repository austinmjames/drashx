import {canonicalLanguageTag} from "./language-availability";
import {sectionTranslationDraftPrefix} from "./commentary-draft";
import type {SectionTranslation} from "./project-section-translation";

export type SectionDraftScope={accountId:string;projectId:number;sectionId:number;target:string|null};
export type SectionDraft={revision:number;baselineBody:string;language:string;body:string};
type StorageLike=Pick<Storage,"getItem"|"setItem"|"removeItem">;
const maxBytes=256*1024,maxAge=24*60*60*1000;
function key(s:SectionDraftScope){
 if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s.accountId)||![s.projectId,s.sectionId].every(id=>Number.isSafeInteger(id)&&id>0))return null;
 const tag=s.target===null?"new":canonicalLanguageTag(s.target);
 return tag?sectionTranslationDraftPrefix+[s.accountId.toLowerCase(),s.projectId,s.sectionId,s.target===null?"new":"language-"+tag.toLowerCase()].join(":"):null;
}
function clean(s:SectionDraftScope,value:unknown):SectionDraft|null{
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const d=value as Record<string,unknown>;
 if(typeof d.revision!=="number"||!Number.isSafeInteger(d.revision)||d.revision<0||typeof d.baselineBody!=="string"||d.baselineBody.length>40000||typeof d.language!=="string"||d.language.length>100||typeof d.body!=="string"||d.body.length>60000)return null;
 if(s.target===null?(d.revision!==0||d.baselineBody!==""):(d.revision===0||canonicalLanguageTag(d.language)!==canonicalLanguageTag(s.target)))return null;
 return {revision:d.revision,baselineBody:d.baselineBody,language:d.language,body:d.body};
}
export function sectionDraftMatches(s:SectionDraftScope,d:SectionDraft,items:readonly SectionTranslation[]){
 if(s.target===null){
  const tag=canonicalLanguageTag(d.language);
  return d.revision===0&&(!tag||!items.some(item=>item.language.toLowerCase()===tag.toLowerCase()));
 }
 const item=items.find(item=>item.language.toLowerCase()===s.target?.toLowerCase());
 return !!item&&item.revision===d.revision&&item.body===d.baselineBody;
}
export function keepSectionDraft(storage:StorageLike,s:SectionDraftScope,value:SectionDraft,now=Date.now()){
 const scoped=key(s),d=clean(s,value);if(!scoped||!d||!Number.isFinite(now)||now<=0)return false;
 try{const raw=JSON.stringify({updatedAt:now,draft:d});if(new TextEncoder().encode(raw).byteLength>maxBytes)return false;storage.setItem(scoped,raw);return true;}catch{return false;}
}
export function discardSectionDraft(storage:StorageLike,s:SectionDraftScope){
 const scoped=key(s);if(scoped)try{storage.removeItem(scoped);}catch{/* Storage is best effort. */}
}
export function recoverSectionDraft(storage:StorageLike,s:SectionDraftScope,now=Date.now()):SectionDraft|null{
 const scoped=key(s);if(!scoped||!Number.isFinite(now))return null;
 try{const raw=storage.getItem(scoped);if(!raw)return null;if(new TextEncoder().encode(raw).byteLength<=maxBytes){const item=JSON.parse(raw);if(typeof item?.updatedAt==="number"&&item.updatedAt>0&&item.updatedAt<=now&&now-item.updatedAt<=maxAge){const d=clean(s,item.draft);if(d)return d;}}}catch{/* An unusable draft cannot block opening the saved translation. */}
 discardSectionDraft(storage,s);return null;
}
