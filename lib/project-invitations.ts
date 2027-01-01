import { isProjectAccessLevel, isProjectPermission, type ProjectAccessLevel, type ProjectPermission } from "./project-access";

export type InviteIdentity={kind:"username"|"email";value:string};
export function parseInviteIdentity(value:unknown):InviteIdentity|null{
  if(typeof value!=="string"||value.length>254||value!==value.trim()||/[\s\u0000-\u001f\u007f]/u.test(value))return null;
  if(/^@?[a-z][a-z0-9-]{2,29}$/i.test(value))return {kind:"username",value:value.replace(/^@/,"").toLowerCase()};
  const email=/^[a-z0-9.!#$%&'*+/=?^_{}|~-]{1,64}@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
  if(email.test(value)){const local=value.split("@")[0];if(!local.startsWith(".")&&!local.endsWith(".")&&!local.includes(".."))return {kind:"email",value:value.toLowerCase()};}
  return null;
}
export type InboundInvitation={kind:"username"|"email";id:number;projectTitle:string;accessLevel:ProjectAccessLevel;permissions:ProjectPermission[];inviterUsername:string;expiresAt:string;revision?:number};
export type UsernameInvitation={id:number;requestedUsername:string;accessLevel:ProjectAccessLevel;expiresAt:string;state:"pending"|"accepted"|"declined"|"revoked"|"expired";permissions?:ProjectPermission[];revision?:number};
export function parseInviteId(value:unknown):number|null{
  const id=typeof value==="string"&&/^[1-9]\d*$/.test(value)?Number(value):value;
  return typeof id==="number"&&Number.isSafeInteger(id)&&id>0?id:null;
}
export function parseInviteRevision(value:unknown):number|null{
  const n=typeof value==="string"&&/^\d+$/.test(value)?Number(value):value;
  return typeof n==="number"&&Number.isSafeInteger(n)&&n>=0?n:null;
}
const isDate=(value:unknown):value is string=>typeof value==="string"&&Number.isFinite(Date.parse(value));
function object(value:unknown):Record<string,unknown>|null{return value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:null;}
function permissions(value:unknown):ProjectPermission[]|null{
  return Array.isArray(value)&&value.every(isProjectPermission)&&value.length===new Set(value).size?value:null;
}
export function decodeInboundInvitations(value:unknown):InboundInvitation[]{
  if(!Array.isArray(value))return [];
  return value.flatMap(item=>{
    const row=object(item);if(!row)return [];
    const id=parseInviteId(row.id),p=permissions(row.permissions);
    if(id===null||!p||(row.kind!=="username"&&row.kind!=="email")||typeof row.project_title!=="string"||
      !row.project_title.trim()||!isProjectAccessLevel(row.access_level)||typeof row.inviter_username!=="string"||
      !/^@[a-z][a-z0-9-]{2,29}$/.test(row.inviter_username)||!isDate(row.expires_at))return [];
    const revision=parseInviteRevision(row.access_revision);
    if(row.access_revision!==undefined&&revision===null)return [];
    return [{kind:row.kind,id,projectTitle:row.project_title,accessLevel:row.access_level,permissions:p,inviterUsername:row.inviter_username,expiresAt:row.expires_at,...(revision!==null?{revision}:{})}];
  });
}
export function decodeUsernameOutbox(value:unknown):UsernameInvitation[]{
  if(!Array.isArray(value))return [];
  return value.flatMap(item=>{
    const row=object(item);if(!row)return [];
    const id=parseInviteId(row.id),state=row.state;
    if(id===null||typeof row.requested_username!=="string"||!/^([a-z][a-z0-9-]{2,29})$/.test(row.requested_username)||
      !isProjectAccessLevel(row.access_level)||!isDate(row.expires_at)||
      (state!=="pending"&&state!=="accepted"&&state!=="declined"&&state!=="revoked"&&state!=="expired"))return [];
    const revision=parseInviteRevision(row.access_revision),p=permissions(row.permissions);
    if(row.access_revision!==undefined&&(revision===null||!p))return [];
    return [{id,requestedUsername:row.requested_username,accessLevel:row.access_level,expiresAt:row.expires_at,state,...(revision!==null&&p?{revision,permissions:p}:{})}];
  });
}
export type InvitationLinkState={requiresConfirmation:boolean;id:number;projectTitle:string;accessLevel:ProjectAccessLevel;permissions:ProjectPermission[];expiresAt:string;revision?:number};
export function decodeInvitationLinkState(value:unknown):InvitationLinkState|null{
  const row=object(value);if(!row)return null;
  const id=parseInviteId(row.id),p=permissions(row.permissions);
  const revision=parseInviteRevision(row.access_revision);if(row.access_revision!==undefined&&revision===null)return null;
  return id!==null&&p&&typeof row.requires_confirmation==="boolean"&&typeof row.project_title==="string"&&
    row.project_title.trim()&&isProjectAccessLevel(row.access_level)&&isDate(row.expires_at)?
    {requiresConfirmation:row.requires_confirmation,id,projectTitle:row.project_title,accessLevel:row.access_level,permissions:p,expiresAt:row.expires_at,...(revision!==null?{revision}:{})}:null;
}
export function formatInvitationExpiry(value:string){return new Intl.DateTimeFormat("en-US",{dateStyle:"medium",timeZone:"UTC"}).format(new Date(value));}
export function safeInviteCount(value:unknown):number{return typeof value==="number"&&Number.isSafeInteger(value)&&value>0?Math.min(value,1000):0;}
export type EmailInvitation={id:number;email:string;role:"editor"|"viewer";access_level?:ProjectAccessLevel|null;token:string|null;expires_at:string;state?:"pending"|"expired"|"declined";permissions?:ProjectPermission[];revision?:number};
/** Supabase returns untrusted RPC/legacy table data. Do not render arbitrary
 * token paths or pretend a declined/expired token is actionable. */
export function decodeEmailOutbox(value:unknown):EmailInvitation[]{
  if(!Array.isArray(value))return [];
  return value.flatMap((item):EmailInvitation[]=>{
    const row=object(item);if(!row)return [];
    const id=parseInviteId(row.id),state=row.state;
    if(id===null||typeof row.email!=="string"||!row.email||row.email.length>254||!isDate(row.expires_at)||
      (row.role!=="editor"&&row.role!=="viewer")||
      (row.access_level!==undefined&&row.access_level!==null&&!isProjectAccessLevel(row.access_level))||
      (state!==undefined&&state!=="pending"&&state!=="expired"&&state!=="declined"))return [];
    const token=typeof row.token==="string"&&/^[a-f0-9]{64}$/.test(row.token)?row.token:null;
    if((state===undefined||state==="pending")&&!token)return [];
    const revision=parseInviteRevision(row.access_revision),p=permissions(row.permissions);
    if(row.access_revision!==undefined&&(revision===null||!p))return [];
    return [{id,email:row.email,role:row.role,access_level:row.access_level as ProjectAccessLevel|null|undefined,token:state==="expired"||state==="declined"?null:token,expires_at:row.expires_at,state,...(revision!==null&&p?{revision,permissions:p}:{})}];
  });
}

/** The projects offered on someone's public profile (#71). Anything unreadable offers none. */
export type InviteProject={slug:string;title:string};
export function decodeInviteProjects(value:unknown):InviteProject[]{
  if(!Array.isArray(value))return [];
  return value.flatMap(row=>typeof row?.slug==="string"&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug)&&typeof row.title==="string"&&row.title.trim()?[{slug:row.slug,title:row.title}]:[]);
}
