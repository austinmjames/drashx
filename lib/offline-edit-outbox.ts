/** AUS-272 Phase 2: local-only protocol. Never requests a network write. */
export const OUTBOX_MAX_BYTES=4_000_000;
export const OUTBOX_MAX_OPERATIONS=100;
export const OUTBOX_MAX_OPERATION_BYTES=160_000;
export type OutboxScope={accountId:string;projectId:number};
export type OfflineTarget={kind:"commentary"|"translation";verseId:number;entryId:number|null;editionId:number|null;draftId:string|null};
export type OfflineEdit={
  operationId:string;target:OfflineTarget;
  /** Exact server-issued revision digest from the authorized original snapshot. */
  baseRevision:string;payload:string;state:"queued"|"inflight"|"conflict"|"blocked";createdAt:number;
};
export type OfflineOutbox={version:1;scope:OutboxScope;operations:OfflineEdit[]};
export type OutboxRefusal="invalid"|"scope"|"duplicate"|"busy"|"quota"|"state";
export type AppliedOfflineReceipt={operationId:string;target:OfflineTarget;newRevision:string;resultEntryId:number|null};
export type OutboxChange={ok:true;outbox:OfflineOutbox;receipt?:AppliedOfflineReceipt}|{ok:false;reason:OutboxRefusal};
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,expected:string[])=>Object.keys(v).length===expected.length&&expected.every(k=>Object.hasOwn(v,k));
export const offlineUuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u.test(v);
const account=(v:unknown):v is string=>typeof v==="string"&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u.test(v);
const positive=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>0;
const digest=(v:unknown):v is string=>typeof v==="string"&&/^sha256:[a-f0-9]{64}$/u.test(v);
const validText=(v:unknown):v is string=>typeof v==="string"&&v.length<=OUTBOX_MAX_OPERATION_BYTES&&v.trim().length>0&&!/\p{Surrogate}/u.test(v)&&new TextEncoder().encode(v).length<=OUTBOX_MAX_OPERATION_BYTES;
export function validOutboxScope(v:unknown):v is OutboxScope {
 return obj(v)&&keys(v,["accountId","projectId"])&&account(v.accountId)&&positive(v.projectId);
}
export function sameOutboxScope(a:OutboxScope,b:OutboxScope):boolean {
 return a.accountId===b.accountId&&a.projectId===b.projectId;
}
export function validOfflineTarget(v:unknown):v is OfflineTarget {
 if(!obj(v)||!keys(v,["kind","verseId","entryId","editionId","draftId"])||!positive(v.verseId))return false;
 // A translation operation always targets a precise existing editable edition.
 // Commentary creation is a separate idempotent, receipt-backed operation.
 return v.kind==="commentary"&&v.editionId===null&&((v.entryId===null&&offlineUuid(v.draftId))||(positive(v.entryId)&&v.draftId===null))||
  v.kind==="translation"&&v.entryId===null&&positive(v.editionId)&&v.draftId===null;
}
export const offlineTargetKey=(v:OfflineTarget)=>JSON.stringify([v.kind,v.verseId,v.entryId,v.editionId,v.draftId]);
export function validOfflineEdit(v:unknown):v is OfflineEdit {
 return obj(v)&&keys(v,["operationId","target","baseRevision","payload","state","createdAt"])&&offlineUuid(v.operationId)&&
  validOfflineTarget(v.target)&&digest(v.baseRevision)&&validText(v.payload)&&
  (v.state==="queued"||v.state==="inflight"||v.state==="conflict"||v.state==="blocked")&&
  typeof v.createdAt==="number"&&Number.isSafeInteger(v.createdAt)&&v.createdAt>=0;
}
export function validOfflineOutbox(v:unknown):v is OfflineOutbox {
 if(!obj(v)||!keys(v,["version","scope","operations"])||v.version!==1||!validOutboxScope(v.scope)||!Array.isArray(v.operations)||
  v.operations.length>OUTBOX_MAX_OPERATIONS||!v.operations.every(validOfflineEdit))return false;
 const operations=v.operations as OfflineEdit[];
 if(new Set(operations.map(x=>x.operationId)).size!==operations.length||
  new Set(operations.map(x=>offlineTargetKey(x.target))).size!==operations.length||
  operations.filter(x=>x.state==="inflight").length>1)return false;
 return new TextEncoder().encode(JSON.stringify(v)).length<=OUTBOX_MAX_BYTES;
}
const reject=(reason:OutboxRefusal):OutboxChange=>({ok:false,reason});
export function emptyOfflineOutbox(scope:OutboxScope):OfflineOutbox {
 if(!validOutboxScope(scope))throw new Error("Invalid offline scope");
 return {version:1,scope:{...scope},operations:[]};
}
function update(box:OfflineOutbox,operations:OfflineEdit[]):OutboxChange{
 const outbox={version:1 as const,scope:{...box.scope},operations};
 return validOfflineOutbox(outbox)?{ok:true,outbox}:reject("quota");
}
/** New ID on an unsent revision. Never mutate an operation that could have
 * reached the server: its receipt must bind exact bytes/target/base revision. */
export function queueOfflineEdit(box:OfflineOutbox,scope:OutboxScope,edit:OfflineEdit):OutboxChange{
 if(!validOfflineOutbox(box)||!validOutboxScope(scope)||!validOfflineEdit(edit)||edit.state!=="queued")return reject("invalid");
 if(!sameOutboxScope(box.scope,scope))return reject("scope");
 const duplicate=box.operations.find(x=>x.operationId===edit.operationId);
 if(duplicate)return JSON.stringify(duplicate)===JSON.stringify(edit)?{ok:true,outbox:box}:reject("duplicate");
 const previous=box.operations.find(x=>offlineTargetKey(x.target)===offlineTargetKey(edit.target));
 if(previous&&(previous.state!=="queued"||previous.baseRevision!==edit.baseRevision))return reject("busy");
 const operations=previous?box.operations.map(x=>x===previous?structuredClone(edit):x):[...box.operations,structuredClone(edit)];
 return update(box,operations);
}
/** Select only one request; the app must persist this inflight state before
 * sending and use the same immutable ID after a timeout/reload. No background
 * service worker or automatic auth token handling. */
export function nextOfflineSend(box:OfflineOutbox,scope:OutboxScope,verifiedOnline:boolean):OfflineEdit|null{
 if(!verifiedOnline||!validOfflineOutbox(box)||!validOutboxScope(scope)||!sameOutboxScope(box.scope,scope)||
  box.operations.some(x=>x.state==="blocked"))return null;
 return structuredClone(box.operations.find(x=>x.state==="inflight")??box.operations.find(x=>x.state==="queued")??null);
}
export function beginOfflineSend(box:OfflineOutbox,scope:OutboxScope,operationId:string,verifiedOnline:boolean):OutboxChange{
 const candidate=nextOfflineSend(box,scope,verifiedOnline);
 if(!candidate||candidate.operationId!==operationId)return reject("state");
 return update(box,box.operations.map(x=>x.operationId===operationId?{...x,state:"inflight"}:x));
}
export type OfflineServerOutcome=
 |{operationId:string;target:OfflineTarget;status:"applied";baseRevision:string;newRevision:string;payloadDigest:string;resultEntryId:number|null}
 |{operationId:string;target:OfflineTarget;status:"conflict"|"blocked";baseRevision:string;payloadDigest:string};
export async function offlinePayloadDigest(payload:string):Promise<string>{
 if(!validText(payload))throw new Error("Invalid offline payload");
 const result=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(payload));
 return "sha256:"+Array.from(new Uint8Array(result),n=>n.toString(16).padStart(2,"0")).join("");
}
/** Accept only an exact bound receipt after the server committed. Ambiguous
 * network errors never call this; keep the inflight payload for same-ID retry. */
export async function applyOfflineOutcome(box:OfflineOutbox,scope:OutboxScope,outcome:OfflineServerOutcome):Promise<OutboxChange>{
 if(!validOfflineOutbox(box)||!validOutboxScope(scope)||!sameOutboxScope(box.scope,scope))return reject("scope");
 if(!outcome||!offlineUuid(outcome.operationId)||!validOfflineTarget(outcome.target)||!digest(outcome.baseRevision)||
  !digest(outcome.payloadDigest)||!["applied","conflict","blocked"].includes(outcome.status))return reject("invalid");
 const snapshot=structuredClone(box),receipt=structuredClone(outcome);
 const row=snapshot.operations.find(x=>x.operationId===receipt.operationId);
 if(!row||row.state!=="inflight"||offlineTargetKey(row.target)!==offlineTargetKey(receipt.target)||
  row.baseRevision!==receipt.baseRevision||await offlinePayloadDigest(row.payload)!==receipt.payloadDigest)return reject("state");
 if(receipt.status==="applied"){
  if(!digest(receipt.newRevision)||(row.target.kind==="commentary"? !positive(receipt.resultEntryId)||
    (row.target.entryId!==null&&row.target.entryId!==receipt.resultEntryId):receipt.resultEntryId!==null))return reject("invalid");
  const changed=update(snapshot,snapshot.operations.filter(x=>x!==row));
  return changed.ok?{...changed,receipt:{operationId:row.operationId,target:row.target,newRevision:receipt.newRevision,resultEntryId:receipt.resultEntryId}}:changed;
 }
 return update(snapshot,snapshot.operations.map(x=>x===row?{...x,state:receipt.status as "conflict"|"blocked"}:x));
}
/** Conflict retry is a *new* operation only after human review of latest server
 * version. Never replace inflight or blocked entries silently. */
export function resolveOfflineConflict(box:OfflineOutbox,scope:OutboxScope,priorId:string,reviewed:OfflineEdit,confirmed:boolean):OutboxChange{
 if(!confirmed||!validOfflineOutbox(box)||!validOutboxScope(scope)||!sameOutboxScope(box.scope,scope)||
  !validOfflineEdit(reviewed)||reviewed.state!=="queued")return reject("invalid");
 const prior=box.operations.find(x=>x.operationId===priorId);
 if(!prior||prior.state!=="conflict"||prior.operationId===reviewed.operationId||
  offlineTargetKey(prior.target)!==offlineTargetKey(reviewed.target)||prior.baseRevision===reviewed.baseRevision||
  box.operations.some(x=>x.operationId===reviewed.operationId))return reject("state");
 return update(box,box.operations.map(x=>x===prior?structuredClone(reviewed):x));
}

/** Explicit user discard of a known unsent/blocked/conflicted edit. An
 * inflight request might already have committed; resolve its receipt first. */
export function discardOfflineEdit(box:OfflineOutbox,scope:OutboxScope,operationId:string,confirmed:boolean):OutboxChange{
 if(!confirmed||!validOfflineOutbox(box)||!validOutboxScope(scope)||!sameOutboxScope(box.scope,scope)||!offlineUuid(operationId))return reject("invalid");
 const prior=box.operations.find(x=>x.operationId===operationId);
 if(!prior||prior.state==="inflight")return reject("state");
 return update(box,box.operations.filter(x=>x!==prior));
}
