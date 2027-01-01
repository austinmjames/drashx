import {offlineUuid} from "./offline-edit-outbox";
import {validOfflineVaultEnvelope,type OfflineVaultEnvelope} from "./offline-edit-vault";

/** Separate from the public reader's IndexedDB. It accepts ciphertext only.
 * No invocation until explicit device opt-in in the future UI. */
const DB_NAME="drashx-private-edit-vault";
const STORE="encrypted-vaults";
export type VaultStorageResult="stored"|"stale"|"corrupt"|"unavailable"|"invalid"|"removed";
export type VaultRead={status:"found";envelope:OfflineVaultEnvelope}|{status:"missing"|"corrupt"|"unavailable"|"invalid"};
export function openOfflineVaultStorage(factory:IDBFactory):Promise<IDBDatabase|null>{
 return new Promise(resolve=>{
  try{
   const request=factory.open(DB_NAME,1);
   let finished=false;
   const finish=(db:IDBDatabase|null)=>{if(finished){db?.close();return;}finished=true;resolve(db);};
   request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(STORE))request.result.createObjectStore(STORE,{keyPath:"vaultId"});};
   request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>db.close();finish(db);};
   request.onerror=()=>finish(null);request.onblocked=()=>finish(null);
  }catch{resolve(null);}
 });
}
export function readOfflineVaultStorage(db:IDBDatabase,vaultId:string):Promise<VaultRead>{
 if(!offlineUuid(vaultId))return Promise.resolve({status:"invalid"});
 return new Promise(resolve=>{
  try{
   const tx=db.transaction(STORE,"readonly"),request=tx.objectStore(STORE).get(vaultId);
   request.onsuccess=()=>{
    const value:unknown=request.result;
    resolve(value===undefined?{status:"missing"}:validOfflineVaultEnvelope(value)&&value.vaultId===vaultId?
     {status:"found",envelope:value}:{status:"corrupt"});
   };
   request.onerror=()=>resolve({status:"unavailable"});tx.onabort=()=>resolve({status:"unavailable"});
  }catch{resolve({status:"unavailable"});}
 });
}
/** Atomic compare-and-swap across tabs. Success is only reported on transaction
 * completion; quota/error/abort leave previous ciphertext intact. */
export function writeOfflineVaultStorage(db:IDBDatabase,envelope:OfflineVaultEnvelope,expectedTag:string|null):Promise<VaultStorageResult>{
 if(!validOfflineVaultEnvelope(envelope)||(expectedTag!==null&&!offlineUuid(expectedTag))||expectedTag===envelope.tag)return Promise.resolve("invalid");
 const next=structuredClone(envelope);
 return new Promise(resolve=>{
  try{
   const tx=db.transaction(STORE,"readwrite"),store=tx.objectStore(STORE),request=store.get(next.vaultId);
   let result:VaultStorageResult="stale";
   request.onsuccess=()=>{
    const prior:unknown=request.result;
    if(prior!==undefined&&!validOfflineVaultEnvelope(prior)){result="corrupt";return;}
    if((prior===undefined?null:prior.tag)!==expectedTag)return;
    if(prior!==undefined&&(prior.vaultId!==next.vaultId||prior.salt.some((b,i)=>b!==next.salt[i]))){result="invalid";return;}
    try{store.put(next);result="stored";}catch{result="unavailable";}
   };
   tx.oncomplete=()=>resolve(result);tx.onabort=()=>resolve("unavailable");tx.onerror=()=>resolve("unavailable");
  }catch{resolve("unavailable");}
 });
}
/** User chooses explicit deletion of the exact vault/version. A stale tab
 * cannot delete another tab's newer unsynced text. */
export function removeOfflineVaultStorage(db:IDBDatabase,vaultId:string,expectedTag:string,confirmed:boolean):Promise<VaultStorageResult>{
 if(!confirmed||!offlineUuid(vaultId)||!offlineUuid(expectedTag))return Promise.resolve("invalid");
 return new Promise(resolve=>{
  try{
   const tx=db.transaction(STORE,"readwrite"),store=tx.objectStore(STORE),request=store.get(vaultId);
   let result:VaultStorageResult="stale";
   request.onsuccess=()=>{
    const prior:unknown=request.result;
    if(prior===undefined)return;
    if(!validOfflineVaultEnvelope(prior)){result="corrupt";return;}
    if(prior.vaultId!==vaultId||prior.tag!==expectedTag)return;
    try{store.delete(vaultId);result="removed";}catch{result="unavailable";}
   };
   tx.oncomplete=()=>resolve(result);tx.onabort=()=>resolve("unavailable");tx.onerror=()=>resolve("unavailable");
  }catch{resolve("unavailable");}
 });
}
/** Recovery for a damaged copy only: it has no version to compare, and nothing in it can be opened. */
export function purgeCorruptOfflineVaultStorage(db:IDBDatabase,vaultId:string,confirmed:boolean):Promise<VaultStorageResult>{
 if(!confirmed||!offlineUuid(vaultId))return Promise.resolve("invalid");
 return new Promise(resolve=>{
  try{
   const tx=db.transaction(STORE,"readwrite"),store=tx.objectStore(STORE),request=store.get(vaultId);
   let result:VaultStorageResult="stale";
   request.onsuccess=()=>{
    const prior:unknown=request.result;
    if(prior===undefined||validOfflineVaultEnvelope(prior)&&prior.vaultId===vaultId)return;
    try{store.delete(vaultId);result="removed";}catch{result="unavailable";}
   };
   tx.oncomplete=()=>resolve(result);tx.onabort=()=>resolve("unavailable");tx.onerror=()=>resolve("unavailable");
  }catch{resolve("unavailable");}
 });
}
