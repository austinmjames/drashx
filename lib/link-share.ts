import {decodeSnapshot,isPublicWorkId,isWorkKind,type WorkSnapshot,type WorkKind} from "./public-work-publication";
import {publicWorkShareTitle,publicWorkExcerpt,publicShareHashtag,type PublicShareData} from "./public-work-sharing";
const record=(v:unknown):Record<string,unknown>|null=>v!==null&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:null;
const tag=(v:unknown):v is string|null=>v===null||typeof v==="string"&&[...v].length<=40&&/^[\p{L}\p{N}\p{M}_]+$/u.test(v);
export const linkSharePath=(id:string)=>"/shared-works/"+id;
export const linkShareReviewPath=(slug:string,kind:WorkKind,id:number)=>"/projects/"+encodeURIComponent(slug)+"/link-share/"+kind+"/"+id;
export type LinkShare=WorkSnapshot&{id:string;kind:WorkKind;book:string|null;chapter:number|null;sharedAt:string;projectTag:string|null;religionTag:string|null;/** Only while the project is public and the author agreed to name it. */project:{id:string;title:string}|null};
export function decodeLinkShare(v:unknown):LinkShare|null{
 const r=record(v),s=decodeSnapshot(v);
 if(!r||!s||!isPublicWorkId(r.id)||!isWorkKind(r.kind)||!tag(r.project_tag)||!tag(r.religion_tag)||!(r.book_slug===null||typeof r.book_slug==="string"&&/^[a-z0-9-]+$/.test(r.book_slug))||!(r.chapter_number===null||Number.isSafeInteger(r.chapter_number)&&Number(r.chapter_number)>0)||typeof r.shared_at!=="string"||!Number.isFinite(Date.parse(r.shared_at)))return null;
 const from=record(r.project),project=from&&isPublicWorkId(from.public_id)&&typeof from.title==="string"&&from.title.trim()?{id:from.public_id,title:from.title}:null;
 return {...s,project,id:r.id,kind:r.kind,book:r.book_slug,chapter:r.chapter_number as number|null,sharedAt:r.shared_at,projectTag:r.project_tag,religionTag:r.religion_tag};
}
export function approvedLinkShareData(work:LinkShare,origin:string):PublicShareData|null{
 if(!isPublicWorkId(work.id))return null;
 try{const url=new URL(origin);if(!["http:","https:"].includes(url.protocol)||url.username||url.password)return null;
 return {url:new URL(linkSharePath(work.id),url.origin).href,title:publicWorkShareTitle(work.kind,work.title,work.reference),kind:work.kind,reference:work.reference,excerpt:publicWorkExcerpt(work.body),projectTag:publicShareHashtag(work.projectTag),religionTag:work.religionTag};}catch{return null;}
}
export type LinkShareState={enabled:boolean;canAuthor:boolean;canOwner:boolean;sourceChanged:boolean;visible:boolean;revision:number;state:"none"|"pending"|"shared"|"withdrawn";id:string|null;sourceHash:string;source:WorkSnapshot;snapshot:(WorkSnapshot&{projectTag:string|null;religionTag:string|null})|null};
export function decodeLinkShareState(v:unknown):LinkShareState|null{
 const r=record(v);if(!r||typeof r.enabled!=="boolean"||typeof r.can_author!=="boolean"||typeof r.can_owner!=="boolean"||typeof r.source_changed!=="boolean"||!Number.isSafeInteger(r.revision)||Number(r.revision)<0||!["none","pending","shared","withdrawn"].includes(String(r.state))||!(r.id===null||isPublicWorkId(r.id))||typeof r.source_hash!=="string"||!/^[a-f0-9]{64}$/.test(r.source_hash))return null;
 const source=decodeSnapshot(r.source),s=record(r.snapshot),snapshot=decodeSnapshot(s);
 if(!source||((r.state==="pending"||r.state==="shared")&&(!s||!snapshot||!tag(s.project_tag)||!tag(s.religion_tag))))return null;
 return {enabled:r.enabled,canAuthor:r.can_author,canOwner:r.can_owner,sourceChanged:r.source_changed,visible:r.visible===true,revision:Number(r.revision),state:r.state as LinkShareState["state"],id:r.id,sourceHash:r.source_hash,source,snapshot:s&&snapshot&&tag(s.project_tag)&&tag(s.religion_tag)?{...snapshot,projectTag:s.project_tag,religionTag:s.religion_tag}:null};
}

export type ManagedLinkShare={id:string;kind:WorkKind;title:string;reference:string;state:"pending"|"shared"|"withdrawn";revision:number;visible:boolean;sourceId:number|null};
export function decodeManagedLinkShares(v:unknown):ManagedLinkShare[]{
 return Array.isArray(v)?v.flatMap(value=>{const r=record(value);
 if(!r||!isPublicWorkId(r.id)||!isWorkKind(r.kind)||typeof r.title!=="string"||!r.title.trim()||typeof r.reference!=="string"||!["pending","shared","withdrawn"].includes(String(r.state))||!Number.isSafeInteger(r.revision)||Number(r.revision)<1)return [];
 return [{id:r.id,kind:r.kind,title:r.title,reference:r.reference,state:r.state as ManagedLinkShare["state"],revision:Number(r.revision),visible:r.visible===true,sourceId:Number.isSafeInteger(r.source_id)&&Number(r.source_id)>0?Number(r.source_id):null}];
 }):[];
}

/** A pending or shared snapshot remains revocable even when temporarily invisible. */
export function canWithdrawLinkShare(state: Pick<LinkShareState,"id"|"state"|"revision"|"canAuthor"|"canOwner">): boolean {
 return Boolean(state.id&&(state.canAuthor||state.canOwner)&&state.revision>=1&&(state.state==="pending"||state.state==="shared"));
}
