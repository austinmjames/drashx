import {isProjectAccessLevel,isProjectPermission,type ProjectAccessLevel,type ProjectPermission} from "./project-access";
import {parseInviteId,parseInviteRevision} from "./project-invitations";
export const singleInviteStorageKey="drashx:join-token";
export const singleInviteStorageLifetimeMs=2*60*60*1000;
export function validSingleInviteToken(value:unknown):value is string{return typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);}
export function singleInvitePath(token:string):string|null{return validSingleInviteToken(token)?"/join#"+token:null;}
export function decodeSingleInviteStorage(value:string|null,now:number):string|null{
 try{
  const row=value?JSON.parse(value):null;
  return row&&validSingleInviteToken(row.token)&&typeof row.savedAt==="number"&&Number.isFinite(row.savedAt)&&
   row.savedAt<=now&&now-row.savedAt<singleInviteStorageLifetimeMs?row.token:null;
 }catch{return null;}
}
function record(value:unknown):Record<string,unknown>|null{return value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:null;}
const date=(value:unknown):value is string=>typeof value==="string"&&Number.isFinite(Date.parse(value));
const permissions=(value:unknown):ProjectPermission[]|null=>Array.isArray(value)&&value.every(isProjectPermission)&&new Set(value).size===value.length?value:null;
export type SingleInviteRow={id:number;level:ProjectAccessLevel;permissions:ProjectPermission[];expiresAt:string;state:"pending"|"claimed"|"revoked"|"expired";revision:number;token:string|null};
export function decodeSingleInviteRows(value:unknown):SingleInviteRow[]{
 if(!Array.isArray(value))return [];
 return value.flatMap(item=>{
  const r=record(item);if(!r)return [];
  const id=parseInviteId(r.id),revision=parseInviteRevision(r.access_revision),p=permissions(r.permissions),state=r.state;
  if(id===null||revision===null||!p||!isProjectAccessLevel(r.access_level)||!date(r.expires_at)||
    (state!=="pending"&&state!=="claimed"&&state!=="revoked"&&state!=="expired"))return [];
  return [{id,level:r.access_level,permissions:p,expiresAt:r.expires_at,state,revision,token:state==="pending"&&validSingleInviteToken(r.token)?r.token:null}];
 });
}
export type SingleInvitePreview={title:string;level:ProjectAccessLevel;permissions:ProjectPermission[];expiresAt:string;revision:number;inviter:string};
export function decodeSingleInvitePreview(value:unknown):SingleInvitePreview|null{
 const r=record(value);if(!r)return null;
 const revision=parseInviteRevision(r.access_revision),p=permissions(r.permissions);
 if(revision===null||!p||!isProjectAccessLevel(r.access_level)||!date(r.expires_at)||typeof r.project_title!=="string"||!r.project_title.trim()||
    typeof r.inviter_username!=="string"||!/^@[a-z][a-z0-9-]{2,29}$/.test(r.inviter_username))return null;
 return {title:r.project_title,level:r.access_level,permissions:p,expiresAt:r.expires_at,revision,inviter:r.inviter_username};
}
