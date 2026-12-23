import { studioFootnotes, type StudioFootnote } from "./studio-document";
import {translationDraftPrefix} from "./commentary-draft";

export type TranslationDraftScope = {accountId:string; projectId:number; verseId:number};
export type TranslationDraft = {baseline:string; body:string; notes:StudioFootnote[]};
type DraftStorage = Pick<Storage,"getItem"|"setItem"|"removeItem">;

const maxAge=24*60*60*1000;
const maxBytes=512*1024;
const positive=(n:number)=>Number.isSafeInteger(n)&&n>0;
const bytes=(text:string)=>new TextEncoder().encode(text).byteLength;
function key(scope:TranslationDraftScope) {
  if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(scope.accountId)||!positive(scope.projectId)||!positive(scope.verseId))return null;
  return translationDraftPrefix+[scope.accountId.toLowerCase(),scope.projectId,scope.verseId].join(":");
}
function validated(raw:unknown):TranslationDraft|null {
  if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
  const row=raw as Record<string,unknown>;
  if(typeof row.baseline!=="string"||!/^[a-f0-9]{64}$/.test(row.baseline)||typeof row.body!=="string"||row.body.length>120_000||!Array.isArray(row.notes))return null;
  try {
    const notes=studioFootnotes(JSON.stringify(row.notes));
    return notes?{baseline:row.baseline,body:row.body,notes}:null;
  }catch{return null;}
}
export function keepTranslationDraft(storage:DraftStorage,scope:TranslationDraftScope,value:TranslationDraft,now=Date.now()){
  const scoped=key(scope),draft=validated(value);
  if(!scoped||!draft||!Number.isFinite(now)||now<=0)return false;
  try{
    const encoded=JSON.stringify({updatedAt:now,draft});
    if(bytes(encoded)>maxBytes)return false;
    storage.setItem(scoped,encoded);return true;
  }catch{return false;}
}
export function discardTranslationDraft(storage:DraftStorage,scope:TranslationDraftScope){
  const scoped=key(scope);if(scoped)try{storage.removeItem(scoped);}catch{/* Storage restrictions never prevent leaving an editor. */}
}
export function recoverTranslationDraft(storage:DraftStorage,scope:TranslationDraftScope,now=Date.now()):TranslationDraft|null{
  const scoped=key(scope);
  if(!scoped||!Number.isFinite(now))return null;
  try{
    const value=storage.getItem(scoped);if(!value)return null;
    if(bytes(value)<=maxBytes){
      const row=JSON.parse(value);
      if(typeof row?.updatedAt==="number"&&row.updatedAt>0&&row.updatedAt<=now&&now-row.updatedAt<=maxAge){
        const draft=validated(row.draft);if(draft)return draft;
      }
    }
  }catch{/* Do not block the clean editor on corrupt or inaccessible storage. */}
  discardTranslationDraft(storage,scope);return null;
}
