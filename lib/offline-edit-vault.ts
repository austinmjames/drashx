import {OUTBOX_MAX_BYTES,offlineUuid,sameOutboxScope,validOfflineOutbox,validOutboxScope,type OfflineOutbox,type OutboxScope} from "./offline-edit-outbox";

/** A separate explicit trusted-device vault. No key, scope, project or text is
 * persisted in the envelope; the unlock key remains in memory. */
export const OFFLINE_VAULT_ITERATIONS=600_000;
export type OfflineVaultEnvelope={version:1;vaultId:string;tag:string;salt:Uint8Array<ArrayBuffer>;iv:Uint8Array<ArrayBuffer>;ciphertext:ArrayBuffer};
export type OpenOfflineVault={envelope:OfflineVaultEnvelope;key:CryptoKey;outbox:OfflineOutbox};
const bytes=(v:unknown,len:number):v is Uint8Array<ArrayBuffer>=>v instanceof Uint8Array&&v.length===len&&v.buffer instanceof ArrayBuffer;
const utf8=(v:string)=>new TextEncoder().encode(v);
const validPassphrase=(v:unknown):v is string=>typeof v==="string"&&Array.from(v).length>=15&&Array.from(v).length<=256&&!/\p{Surrogate}/u.test(v)&&v.trim().length>0;
export function validOfflineVaultEnvelope(v:unknown):v is OfflineVaultEnvelope{
 if(!v||typeof v!=="object"||Array.isArray(v))return false;
 const r=v as Record<string,unknown>;
 return Object.keys(r).length===6&&r.version===1&&offlineUuid(r.vaultId)&&offlineUuid(r.tag)&&bytes(r.salt,16)&&bytes(r.iv,12)&&
  r.ciphertext instanceof ArrayBuffer&&r.ciphertext.byteLength>=16&&r.ciphertext.byteLength<=OUTBOX_MAX_BYTES+16;
}
const keyOk=(key:CryptoKey)=>key?.type==="secret"&&key.extractable===false&&key.algorithm.name==="AES-GCM"&&
 (key.algorithm as AesKeyAlgorithm).length===256&&key.usages.includes("encrypt")&&key.usages.includes("decrypt");
const aad=(scope:OutboxScope,id:string,tag:string)=>utf8(JSON.stringify(["drashx-offline-vault",1,scope.accountId,scope.projectId,id,tag]));
async function derive(passphrase:string,salt:Uint8Array<ArrayBuffer>):Promise<CryptoKey>{
 if(!validPassphrase(passphrase)||!bytes(salt,16))throw new Error("Invalid offline vault passphrase");
 const raw=utf8(passphrase);
 try {
  const base=await crypto.subtle.importKey("raw",raw,"PBKDF2",false,["deriveKey"]);
  return await crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:OFFLINE_VAULT_ITERATIONS,hash:"SHA-256"},base,
   {name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
 }finally{raw.fill(0);}
}
async function seal(scope:OutboxScope,key:CryptoKey,id:string,salt:Uint8Array<ArrayBuffer>,box:OfflineOutbox):Promise<OfflineVaultEnvelope>{
 if(!validOutboxScope(scope)||!validOfflineOutbox(box)||!sameOutboxScope(scope,box.scope)||!keyOk(key)||!offlineUuid(id)||!bytes(salt,16))
  throw new Error("Invalid offline vault scope");
 const tag=crypto.randomUUID(),iv=crypto.getRandomValues(new Uint8Array(12));
 const payload=utf8(JSON.stringify(box));
 try{
  const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:aad(scope,id,tag),tagLength:128},key,payload);
  return {version:1,vaultId:id,tag,salt:new Uint8Array(salt),iv,ciphertext};
 }finally{payload.fill(0);}
}
export async function createOfflineVault(scope:OutboxScope,passphrase:string,box:OfflineOutbox):Promise<OpenOfflineVault>{
 if(!validOutboxScope(scope)||!validOfflineOutbox(box)||!sameOutboxScope(scope,box.scope))throw new Error("Invalid offline vault scope");
 const snapshot=structuredClone(box),boundScope={...scope};
 const salt=crypto.getRandomValues(new Uint8Array(16)),key=await derive(passphrase,salt);
 const envelope=await seal(boundScope,key,crypto.randomUUID(),salt,snapshot);
 return {envelope,key,outbox:snapshot};
}
export async function unlockOfflineVault(scope:OutboxScope,passphrase:string,envelope:OfflineVaultEnvelope):Promise<OpenOfflineVault|null>{
 if(!validOutboxScope(scope)||!validOfflineVaultEnvelope(envelope)||!validPassphrase(passphrase))return null;
 const snapshot=structuredClone(envelope),boundScope={...scope};
 let clear:Uint8Array|null=null;
 try{
  const key=await derive(passphrase,snapshot.salt);
  clear=new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv:snapshot.iv,additionalData:aad(boundScope,snapshot.vaultId,snapshot.tag),tagLength:128},key,snapshot.ciphertext));
  const box:unknown=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(clear));
  if(!validOfflineOutbox(box)||!sameOutboxScope(boundScope,box.scope))return null;
  return {envelope:snapshot,key,outbox:box};
 }catch{return null;}finally{clear?.fill(0);}
}
export async function resealOfflineVault(open:OpenOfflineVault,scope:OutboxScope,box:OfflineOutbox):Promise<OfflineVaultEnvelope>{
 if(!open||!validOfflineVaultEnvelope(open.envelope)||!validOfflineOutbox(open.outbox)||!sameOutboxScope(open.outbox.scope,scope))
  throw new Error("Invalid offline vault scope");
 if(!validOfflineOutbox(box)||!sameOutboxScope(scope,box.scope))throw new Error("Invalid offline vault scope");
 const snapshot=structuredClone(box),prior=structuredClone(open.envelope),boundScope={...scope},key=open.key;
 // Verify the key really opens the previous envelope before replacing the only copy.
 let clear:Uint8Array|null=null;
 try{
  if(!keyOk(key))throw new Error("Invalid offline vault key");
  clear=new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv:prior.iv,additionalData:aad(boundScope,prior.vaultId,prior.tag),tagLength:128},key,prior.ciphertext));
  const previous:unknown=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(clear));
  if(!validOfflineOutbox(previous)||!sameOutboxScope(boundScope,previous.scope))throw new Error("Invalid offline vault scope");
  return await seal(boundScope,key,prior.vaultId,prior.salt,snapshot);
 }finally{clear?.fill(0);}
}
/** The same vault after another tab changed it: opened with the key already in memory. */
export async function reopenOfflineVault(open:OpenOfflineVault,scope:OutboxScope,envelope:OfflineVaultEnvelope):Promise<OpenOfflineVault|null>{
 if(!open||!keyOk(open.key)||!validOutboxScope(scope)||!validOfflineVaultEnvelope(envelope)||envelope.vaultId!==open.envelope.vaultId)return null;
 const snapshot=structuredClone(envelope),boundScope={...scope};
 let clear:Uint8Array|null=null;
 try{
  clear=new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv:snapshot.iv,additionalData:aad(boundScope,snapshot.vaultId,snapshot.tag),tagLength:128},open.key,snapshot.ciphertext));
  const box:unknown=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(clear));
  return validOfflineOutbox(box)&&sameOutboxScope(boundScope,box.scope)?{envelope:snapshot,key:open.key,outbox:box}:null;
 }catch{return null;}finally{clear?.fill(0);}
}
