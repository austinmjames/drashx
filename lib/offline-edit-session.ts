import {applyOfflineOutcome,beginOfflineSend,discardOfflineEdit,emptyOfflineOutbox,nextOfflineSend,offlinePayloadDigest,offlineUuid,queueOfflineEdit,resolveOfflineConflict,
 type AppliedOfflineReceipt,type OfflineEdit,type OfflineOutbox,type OutboxChange,type OutboxRefusal,type OutboxScope} from "./offline-edit-outbox";
import {decodeOfflineReceipt,offlineApplyArgs,offlineDeniedReceipt} from "./offline-edit-rpc";
import {openOfflineVaultStorage,purgeCorruptOfflineVaultStorage,readOfflineVaultStorage,removeOfflineVaultStorage,writeOfflineVaultStorage} from "./offline-edit-storage";
import {createOfflineVault,reopenOfflineVault,resealOfflineVault,unlockOfflineVault,type OpenOfflineVault} from "./offline-edit-vault";

/** One person's waiting edits for one project on this device (AUS-272). The key and the text stay in memory
 * while unlocked; only ciphertext is stored. A project is found by a digest of its scope, never its number. */
export type DeviceState="off"|"locked"|"open"|"gone"|"corrupt"|"unavailable";
export type SyncResult="done"|"offline"|"account"|"unsure"|"paused"|"locked";
export type SaveResult={ok:true;receipt?:AppliedOfflineReceipt}|{ok:false;reason:OutboxRefusal|"locked"|"storage"};
export type SyncReply={accountId?:unknown;projectId?:unknown;receipt?:unknown;code?:unknown};
type Send=(body:Record<string,unknown>)=>Promise<SyncReply|null>;
const PREFIX="drashx-offline-vault:";
export const OFFLINE_DEVICE_PROJECTS=10;
const ROOM=20_000_000;

export class OfflineEditSession{
 private opened:OpenOfflineVault|null=null;private queue:Promise<unknown>=Promise.resolve();private db:IDBDatabase|null=null;private syncing:Promise<SyncResult>|null=null;
 constructor(readonly scope:OutboxScope,private readonly show:(box:OfflineOutbox|null)=>void){}
 get outbox():OfflineOutbox|null{return this.opened?.outbox??null;}
 private changed(){this.show(this.outbox);}
 private resting:{iv:Uint8Array<ArrayBuffer>;data:ArrayBuffer}|null=null;
 /** Locks after a pause. What was open stays in memory only, sealed with the key that is then dropped. */
 async rest(open:unknown){
  const vault=this.opened;if(!vault)return;
  const iv=crypto.getRandomValues(new Uint8Array(12)),clear=new TextEncoder().encode(JSON.stringify(open));
  const data=await crypto.subtle.encrypt({name:"AES-GCM",iv},vault.key,clear).catch(()=>null);clear.fill(0);
  this.resting=data&&{iv,data};this.lock();
 }
 async recall():Promise<unknown>{
  const vault=this.opened,kept=this.resting;this.resting=null;if(!vault||!kept)return null;
  try{return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:kept.iv},vault.key,kept.data)));}catch{return null;}
 }
 private async pointer(){return PREFIX+(await offlinePayloadDigest(JSON.stringify([this.scope.accountId,this.scope.projectId]))).slice(7);}
 private async store(){return this.db??=await openOfflineVaultStorage(indexedDB);}
 private async stored(){
  let id:string|null;try{id=localStorage.getItem(await this.pointer());}catch{return {state:"unavailable" as const};}
  if(!offlineUuid(id))return {state:"off" as const};
  const db=await this.store();if(!db)return {state:"unavailable" as const};
  const read=await readOfflineVaultStorage(db,id);
  return read.status==="found"?{state:"locked" as const,id,db,envelope:read.envelope}:{state:read.status==="missing"?"gone" as const:read.status==="corrupt"?"corrupt" as const:"unavailable" as const,id,db};
 }
 async state():Promise<DeviceState>{return this.opened?"open":(await this.stored()).state;}
 async enable(passphrase:string):Promise<"open"|"full"|"unavailable">{
  try{
   if(Object.keys(localStorage).filter(key=>key.startsWith(PREFIX)).length>=OFFLINE_DEVICE_PROJECTS)return "full";
   const room=await navigator.storage?.estimate?.();if(room?.quota!==undefined&&room.quota-(room.usage??0)<ROOM)return "full";
   const db=await this.store();if(!db)return "unavailable";
   const vault=await createOfflineVault(this.scope,passphrase,emptyOfflineOutbox(this.scope));
   // Saved before it is pointed at, so a failure leaves nothing half made.
   if(await writeOfflineVaultStorage(db,vault.envelope,null)!=="stored")return "unavailable";
   localStorage.setItem(await this.pointer(),vault.envelope.vaultId);
   await navigator.storage?.persist?.().catch(()=>false);
   this.opened=vault;this.changed();return "open";
  }catch{return "unavailable";}
 }
 async unlock(passphrase:string):Promise<"open"|"wrong"|"unavailable">{
  const found=await this.stored();if(found.state!=="locked")return "unavailable";
  const vault=await unlockOfflineVault(this.scope,passphrase,found.envelope);if(!vault)return "wrong";
  this.opened=vault;this.changed();return "open";
 }
 lock(){if(!this.opened)return;this.opened=null;this.changed();}
 /** Forgets this device's copy, waiting edits included. The person has already confirmed it. */
 async remove():Promise<boolean>{
  await this.queue.catch(()=>undefined);
  const found=await this.stored();
  if(found.state==="unavailable")return false;
  const gone=found.state==="locked"?await removeOfflineVaultStorage(found.db,found.id,found.envelope.tag,true):found.state==="corrupt"?await purgeCorruptOfflineVaultStorage(found.db,found.id,true):"removed";
  if(gone!=="removed")return false;
  localStorage.removeItem(await this.pointer());this.opened=null;this.changed();return true;
 }
 /** Every change is stored before it counts, and is worked out again when another tab got there first. */
 private change(work:(box:OfflineOutbox)=>OutboxChange|Promise<OutboxChange>):Promise<SaveResult>{
  const run=this.queue.catch(()=>undefined).then(async():Promise<SaveResult>=>{
   for(let attempt=0;attempt<4;attempt++){
    const vault=this.opened,db=await this.store();
    if(!vault||this.opened!==vault)return {ok:false,reason:"locked"};if(!db)return {ok:false,reason:"storage"};
    const next=await work(vault.outbox);if(!next.ok)return next;
    const done={ok:true as const,...(next.receipt?{receipt:next.receipt}:{})};
    if(next.outbox===vault.outbox)return done;
    try{
     const envelope=await resealOfflineVault(vault,this.scope,next.outbox);
     if(this.opened!==vault)return {ok:false,reason:"locked"};
     const written=await writeOfflineVaultStorage(db,envelope,vault.envelope.tag);
     if(written==="stored"){if(this.opened===vault){this.opened={envelope,key:vault.key,outbox:next.outbox};this.changed();}return done;}
     if(written!=="stale")return {ok:false,reason:"storage"};
     const read=await readOfflineVaultStorage(db,vault.envelope.vaultId),fresh=read.status==="found"?await reopenOfflineVault(vault,this.scope,read.envelope):null;
     if(!fresh)return {ok:false,reason:"storage"};
     if(this.opened!==vault)return {ok:false,reason:"locked"};
     this.opened=fresh;this.changed();
    }catch{return {ok:false,reason:"storage"};}
   }
   return {ok:false,reason:"storage"};
  });
  this.queue=run;return run;
 }
 save(edit:Pick<OfflineEdit,"target"|"baseRevision"|"payload">){
  const queued:OfflineEdit={...edit,operationId:crypto.randomUUID(),state:"queued",createdAt:Date.now()};
  return this.change(box=>queueOfflineEdit(box,this.scope,queued));
 }
 discard(operationId:string){return this.change(box=>discardOfflineEdit(box,this.scope,operationId,true));}
 /** The person compared both versions and chose their own. It becomes a new edit on top of the version they saw. */
 keepMine(prior:OfflineEdit,baseRevision:string){
  const reviewed:OfflineEdit={...prior,operationId:crypto.randomUUID(),baseRevision,state:"queued",createdAt:Date.now()};
  return this.change(box=>{
   if(prior.state==="conflict")return resolveOfflineConflict(box,this.scope,prior.operationId,reviewed,true);
   const without=discardOfflineEdit(box,this.scope,prior.operationId,true);
   return without.ok?queueOfflineEdit(without.outbox,this.scope,reviewed):without;
  });
 }
 sync(send:Send,onApplied:(receipt:AppliedOfflineReceipt)=>void=()=>{}):Promise<SyncResult>{return this.syncing??=this.run(send,onApplied).finally(()=>{this.syncing=null;});}
 private async run(send:Send,onApplied:(receipt:AppliedOfflineReceipt)=>void):Promise<SyncResult>{
  // Who is signed in now, asked before the first edit leaves this device.
  const mine=(reply:SyncReply)=>reply.accountId===this.scope.accountId&&reply.projectId===this.scope.projectId;
  if(!this.opened)return "locked";
  const who=await send({action:"check"});if(!who)return "offline";if(!mine(who))return "account";
  for(let turn=0;turn<250;turn++){
   if(!this.opened)return "locked";
   const box:OfflineOutbox=this.opened.outbox,next=nextOfflineSend(box,this.scope,true);
   if(!next)return box.operations.some(edit=>edit.state==="blocked")?"paused":"done";
   if(next.state==="queued"){
    // Marked as sent on this device first: after a lost reply the same edit is asked about, never a second one.
    const begun=await this.change(current=>beginOfflineSend(current,this.scope,next.operationId,true));
    if(!begun.ok&&begun.reason!=="state")return begun.reason==="locked"?"locked":"unsure";
    continue;
   }
   const args=offlineApplyArgs(this.scope,next);if(!args)return "unsure";
   const reply=await send({action:"apply",args});if(!reply)return "unsure";
   if(!mine(reply))return "account";
   const outcome=await decodeOfflineReceipt(reply.receipt,next)??await offlineDeniedReceipt(reply.code,next);if(!outcome)return "unsure";
   const settled=await this.change(current=>applyOfflineOutcome(current,this.scope,outcome));
   if(!settled.ok&&settled.reason!=="state")return settled.reason==="locked"?"locked":"unsure";
   if(settled.ok&&settled.receipt)onApplied(settled.receipt);
  }
  return "unsure";
 }
}
