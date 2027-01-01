import {offlinePayloadDigest,offlineTargetKey,validOfflineEdit,validOfflineTarget,validOutboxScope,type OfflineEdit,type OfflineServerOutcome,type OfflineTarget,type OutboxScope} from "./offline-edit-outbox";

/** AUS-272 conservative server adapter. No network call from this module. */
type Note={sort_order:number;body:string};
type CommentaryPayload={body:string;notes:Note[];style:"lemma"|"note"|"callout";title:string;end:number|null};
type TranslationPayload={body:string;notes:Note[]};
export type OfflinePayload=CommentaryPayload|TranslationPayload;
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,expected:string[])=>Object.keys(v).length===expected.length&&expected.every(k=>Object.hasOwn(v,k));
const positive=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>0;
const digest=(v:unknown):v is string=>typeof v==="string"&&/^sha256:[a-f0-9]{64}$/u.test(v);
const text=(v:unknown,max:number):v is string=>typeof v==="string"&&Array.from(v).length<=max&&!/\p{Surrogate}/u.test(v);
function validNotes(v:unknown,body:string):v is Note[]{
 if(!Array.isArray(v)||v.length>100)return false;
 const seen=new Set<number>();
 for(const n of v){
  if(!object(n)||!keys(n,["sort_order","body"])||!positive(n.sort_order)||n.sort_order>9999||seen.has(n.sort_order)||
   !text(n.body,12000)||!n.body.trim()||n.body!==n.body.trim())return false;
  seen.add(n.sort_order);
 }
 return [...body.matchAll(/\{\{fn:([0-9]+)\}\}/gu)].every(m=>seen.has(Number(m[1]))&&String(Number(m[1]))===m[1]);
}
export function decodeOfflinePayload(kind:OfflineTarget["kind"],v:unknown):OfflinePayload|null{
 if(!object(v)||!text(v.body,20000)||!v.body.trim()||!validNotes(v.notes,v.body))return null;
 if(kind==="translation"&&keys(v,["body","notes"]))return {body:v.body,notes:v.notes};
 if(kind==="commentary"&&keys(v,["body","notes","style","title","end"])&&
  (v.style==="lemma"||v.style==="note"||v.style==="callout")&&text(v.title,200)&&v.title===v.title.trim()&&
  (v.style!=="callout"||!!v.title)&& (v.end===null||positive(v.end))){
  return {body:v.body,notes:v.notes,style:v.style,title:v.title,end:v.end};
 }
 return null;
}
type TargetArgs={p_project:number;p_kind:OfflineTarget["kind"];p_verse:number;p_entry:number|null;p_edition:number|null;p_draft:string|null};
export function offlineSnapshotArgs(scope:OutboxScope,target:OfflineTarget):TargetArgs|null{
 if(!validOutboxScope(scope)||!validOfflineTarget(target))return null;
 return {p_project:scope.projectId,p_kind:target.kind,p_verse:target.verseId,p_entry:target.entryId,p_edition:target.editionId,p_draft:target.draftId};
}
export function offlineApplyArgs(scope:OutboxScope,edit:OfflineEdit):(TargetArgs&{p_operation:string;p_base:string;p_payload:string})|null{
 if(!validOfflineEdit(edit)||edit.state!=="inflight")return null;
 const target=offlineSnapshotArgs(scope,edit.target);if(!target)return null;
 try{if(!decodeOfflinePayload(edit.target.kind,JSON.parse(edit.payload)))return null;}catch{return null;}
 // Preserve exact bytes for server SHA-256 and idempotent retries.
 return {...target,p_operation:edit.operationId,p_base:edit.baseRevision,p_payload:edit.payload};
}
function isPlainOfflineDocument(doc:unknown,body:unknown):boolean{
 if(doc===null)return true;
 if(typeof body!=="string"||!object(doc)||!keys(doc,["type","content"])||doc.type!=="doc"||!Array.isArray(doc.content))return false;
 const lines=body.split("\n"),paragraphs=doc.content;
 return paragraphs.length===lines.length&&lines.every((line,i)=>{
  const n=paragraphs[i] as unknown;
  if(!object(n)||n.type!=="paragraph")return false;
  if(!line)return keys(n,["type"]);
  if(!keys(n,["type","content"])||!Array.isArray(n.content)||n.content.length!==1)return false;
  const t=n.content[0];return object(t)&&keys(t,["type","text"])&&t.type==="text"&&t.text===line;
 });
}
export type OfflineSnapshot={target:OfflineTarget;baseRevision:string;content:OfflinePayload|null};
export function decodeOfflineSnapshot(raw:unknown,expected:OfflineTarget):OfflineSnapshot|null{
 if(!validOfflineTarget(expected)||!object(raw)||!keys(raw,["target","baseRevision","content"])||
  !validOfflineTarget(raw.target)||offlineTargetKey(raw.target)!==offlineTargetKey(expected)||!digest(raw.baseRevision))return null;
 if(raw.content===null)return expected.kind==="commentary"&&expected.entryId===null?{target:expected,baseRevision:raw.baseRevision,content:null}:null;
 if(!object(raw.content))return null;
 const c=raw.content;
 let payload:OfflinePayload|null=null;
 if(expected.kind==="translation"&&keys(c,["body","edition","notes"])&&c.edition==="standard")
  payload=decodeOfflinePayload("translation",{body:c.body,notes:c.notes});
 if(expected.kind==="commentary"&&expected.entryId!==null&&keys(c,["body","document","style","title","end","notes"])&&isPlainOfflineDocument(c.document,c.body)){
  // The DB refuses rich documents; do not interpret stored markup in this adapter.
  payload=decodeOfflinePayload("commentary",{body:c.body,notes:c.notes,style:c.style,title:c.title??"",end:c.end});
 }
 return payload?{target:expected,baseRevision:raw.baseRevision,content:payload}:null;
}
export async function decodeOfflineReceipt(raw:unknown,edit:OfflineEdit):Promise<OfflineServerOutcome|null>{
 if(!validOfflineEdit(edit)||edit.state!=="inflight"||!object(raw)||raw.operationId!==edit.operationId||
  !validOfflineTarget(raw.target)||offlineTargetKey(raw.target)!==offlineTargetKey(edit.target)||raw.baseRevision!==edit.baseRevision||
  raw.payloadDigest!==await offlinePayloadDigest(edit.payload))return null;
 const base={operationId:edit.operationId,target:edit.target,baseRevision:edit.baseRevision,payloadDigest:raw.payloadDigest as string};
 if(raw.status==="conflict"&&keys(raw,["operationId","target","baseRevision","payloadDigest","status"]))return {...base,status:"conflict"};
 if(raw.status==="applied"&&keys(raw,["operationId","target","baseRevision","payloadDigest","status","newRevision","resultEntryId"])&&
  digest(raw.newRevision)&&(edit.target.kind==="commentary"?positive(raw.resultEntryId)&&(edit.target.entryId===null||edit.target.entryId===raw.resultEntryId):raw.resultEntryId===null))
  return {...base,status:"applied",newRevision:raw.newRevision,resultEntryId:raw.resultEntryId as number|null};
 return null;
}
/** A confirmed authorization denial from the authenticated RPC, not an
 * ambiguous network failure. Preserve the exact payload and pause the vault. */
export async function offlineDeniedReceipt(code:unknown,edit:OfflineEdit):Promise<OfflineServerOutcome|null>{
 if(code!=="42501"||!validOfflineEdit(edit)||edit.state!=="inflight")return null;
 return {operationId:edit.operationId,target:edit.target,status:"blocked",baseRevision:edit.baseRevision,payloadDigest:await offlinePayloadDigest(edit.payload)};
}
