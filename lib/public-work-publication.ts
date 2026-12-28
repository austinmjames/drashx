import { publicProjectIdPattern } from "./public-project-publication";

export type WorkKind = "commentary" | "article";
export type WorkSnapshot={title:string;body:string;reference:string;footnotes:{number:number;body:string}[];byline:string|null};
export type WorkSummary={id:string;title:string;reference:string;byline:string|null;publishedAt:string;kind:WorkKind};
export type PublishedWork=WorkSnapshot&WorkSummary&{projectId:string;book:string|null;chapter:number|null};
export type WorkState={enabled:boolean;projectVisible:boolean;canAuthor:boolean;canOwner:boolean;revision:number;state:"none"|"pending"|"published"|"withdrawn";id:string|null;source:WorkSnapshot;sourceHash:string;snapshot:WorkSnapshot|null;sourceChanged:boolean};
const record=(v:unknown):Record<string,unknown>|null=>v!==null&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:null;
export const isWorkKind=(v:unknown):v is WorkKind=>v==="commentary"||v==="article";
export const isPublicWorkId=(v:unknown):v is string=>typeof v==="string"&&publicProjectIdPattern.test(v);
const bound=(v:unknown,n:number):v is string=>typeof v==="string"&&v.trim().length>0&&[...v].length<=n;
const byline=(v:unknown):v is string|null=>v===null||bound(v,80);
export type PublicationMenuLabel = "Publish" | "Unpublish" | "Review publication";
export type PublicationMenuResult = {ok:true;label:PublicationMenuLabel|null}|{ok:false};
/** The exact work-state RPC remains authoritative for publication eligibility.
 * A menu link opens review; it never grants a publication capability. */
export function commentaryPublicationMenuLabel(state:WorkState|null):PublicationMenuLabel|null{
 if(!state||(!state.canAuthor&&!state.canOwner))return null;
 if(state.state==="published")return state.id?"Unpublish":null;
 if(state.state==="pending")return state.id?"Review publication":null;
 return state.canAuthor&&state.enabled&&state.projectVisible?"Publish":null;
}
/** Existing cheap chapter capabilities identify only possible candidates; the
 * menu checks exact project visibility/author state when the user opens it. */
export function commentaryPublicationMenuCandidate(isAuthor:boolean,isOwner:boolean,enabled:boolean,state:ManagedWork["state"]|undefined):boolean{
 return (isAuthor&&enabled)||((isAuthor||isOwner)&&(state==="pending"||state==="published"));
}
export const publicWorkPath=(id:string)=>"/published-works/"+id;
export const workReviewPath=(slug:string,kind:WorkKind,id:number)=>"/projects/"+encodeURIComponent(slug)+"/publication/"+kind+"/"+id;
export function decodeSnapshot(value:unknown):WorkSnapshot|null{
 const r=record(value);if(!r||!bound(r.title,250)||!bound(r.body,150000)||!bound(r.reference,300)||!Array.isArray(r.footnotes)||r.footnotes.length>100)return null;
 const notes:{number:number;body:string}[]=[];
 for(const entry of r.footnotes){const n=record(entry);if(!n||!Number.isSafeInteger(n.number)||Number(n.number)<0||typeof n.body!=="string"||n.body.length>250000)return null;notes.push({number:Number(n.number),body:n.body});}
 if(r.byline!==undefined&&!byline(r.byline))return null;
 return {title:r.title,body:r.body,reference:r.reference,footnotes:notes,byline:r.byline??null};
}
export function decodeWorkState(value:unknown):WorkState|null{
 const r=record(value);if(!r||typeof r.enabled!=="boolean"||typeof r.project_visible!=="boolean"||typeof r.can_author!=="boolean"||typeof r.can_owner!=="boolean"||typeof r.source_changed!=="boolean"||!Number.isSafeInteger(r.revision)||Number(r.revision)<0||!["none","pending","published","withdrawn"].includes(String(r.state))||!(r.public_id===null||isPublicWorkId(r.public_id))||typeof r.source_hash!=="string"||!/^[0-9a-f]{64}$/.test(r.source_hash))return null;
 const source=decodeSnapshot(r.source),snapshot=decodeSnapshot(r.snapshot);
 if(!source||((r.state==="published"||r.state==="pending")&&!snapshot))return null;
 return {enabled:r.enabled,projectVisible:r.project_visible,canAuthor:r.can_author,canOwner:r.can_owner,revision:Number(r.revision),state:r.state as WorkState["state"],id:r.public_id,source,sourceHash:r.source_hash,snapshot,sourceChanged:r.source_changed};
}
function decodeSummary(value:unknown):WorkSummary|null{
 const r=record(value);if(!r||!isPublicWorkId(r.id)||!bound(r.title,250)||!bound(r.reference,300)||!byline(r.byline)||!isWorkKind(r.kind)||typeof r.published_at!=="string"||!Number.isFinite(Date.parse(r.published_at)))return null;
 return {id:r.id,title:r.title,reference:r.reference,byline:r.byline,publishedAt:r.published_at,kind:r.kind};
}
export const decodeWorkSummaries=(v:unknown)=>Array.isArray(v)?v.flatMap(item=>{const row=decodeSummary(item);return row?[row]:[]}):[];
export function decodePublishedWork(v:unknown):PublishedWork|null{
 const r=record(v),summary=decodeSummary(v),snapshot=decodeSnapshot(v);
 if(!r||!summary||!snapshot||!isPublicWorkId(r.project_public_id)||!(r.book_slug===null||typeof r.book_slug==="string"&&/^[a-z0-9-]+$/.test(r.book_slug))||!(r.chapter_number===null||Number.isSafeInteger(r.chapter_number)&&Number(r.chapter_number)>0))return null;
 return {...snapshot,...summary,projectId:r.project_public_id,book:r.book_slug,chapter:r.chapter_number as number|null};
}
export type ManagedWork={id:string;title:string;reference:string;state:"pending"|"published"|"withdrawn";revision:number;visible:boolean;kind:WorkKind|null;sourceId:number|null};
export function decodeManagedWorks(v:unknown):ManagedWork[]{
 return Array.isArray(v)?v.flatMap(item=>{
 const r=record(item);if(!r||!isPublicWorkId(r.id)||!bound(r.title,250)||!bound(r.reference,300)||!["pending","published","withdrawn"].includes(String(r.state))||!Number.isSafeInteger(r.revision)||Number(r.revision)<1)return [];
 return [{id:r.id,title:r.title,reference:r.reference,state:r.state as ManagedWork["state"],revision:Number(r.revision),visible:r.visible===true,kind:isWorkKind(r.kind)?r.kind:null,sourceId:Number.isSafeInteger(r.source_id)&&Number(r.source_id)>0?Number(r.source_id):null}];
 }):[];
}

export const MAX_PREVIEWS=8;
export type WorkPreview=WorkSummary&{opening:string;long:boolean};
export type PreviewChoice=WorkSummary&{chosen:boolean};
export type PreviewChoices={revision:number;shown:boolean;works:PreviewChoice[]};
export const decodeWorkPreviews=(v:unknown):WorkPreview[]=>Array.isArray(v)?v.slice(0,MAX_PREVIEWS).flatMap(item=>{const row=decodeSummary(item),r=record(item);return row&&r&&bound(r.opening,1200)?[{...row,opening:r.opening,long:r.long===true}]:[]}):[];
/** Chosen pieces come first, in the order the owner saved. */
export function decodePreviewChoices(v:unknown):PreviewChoices|null{
 const r=record(v);if(!r||!Number.isSafeInteger(r.revision)||Number(r.revision)<0||!Array.isArray(r.works))return null;
 return {revision:Number(r.revision),shown:r.shown===true,works:r.works.flatMap(item=>{const row=decodeSummary(item);return row?[{...row,chosen:Number.isSafeInteger(record(item)?.place)}]:[]})};
}
