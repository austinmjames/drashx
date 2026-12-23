import { parseProjectBadge,type ProjectBadgeStyle } from "./project-badge";
export const publicProjectIdPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export function publicProjectPath(id:string){return publicProjectIdPattern.test(id)?"/published-projects/"+id:null;}
export type PublishedProject={publicId:string;title:string;about:string;badge:ProjectBadgeStyle|null};
export type ProjectPublicationState={enabled:boolean;published:boolean;publicId:string|null;revision:number;currentTitle:string;currentAbout:string;currentBadge:ProjectBadgeStyle|null;publishedTitle:string|null;publishedAbout:string|null;publishedBadge:ProjectBadgeStyle|null};
function badge(value:unknown):ProjectBadgeStyle|null{return value&&typeof value==="object"&&!Array.isArray(value)?parseProjectBadge(value as Record<string,unknown>):null;}
function validBadge(value:unknown):boolean{return value===null||!!badge(value);}
export function canPublishProjectIdentity(title:string,about:string){return [...title.trim()].length>=1&&[...title.trim()].length<=200&&[...about].length<=2000;}

export function decodePublishedProject(raw:unknown):PublishedProject|null{
 if(!raw||typeof raw!=="object")return null;
 const r=raw as Record<string,unknown>;
 if(typeof r.public_id!=="string"||!publicProjectIdPattern.test(r.public_id)||typeof r.title!=="string"||!r.title.trim()||r.title.length>400||typeof r.about!=="string"||!canPublishProjectIdentity(r.title,r.about)||!validBadge(r.badge))return null;
 return {publicId:r.public_id,title:r.title,about:r.about,badge:badge(r.badge)};
}
export function decodeProjectPublication(raw:unknown):ProjectPublicationState|null{
 if(!raw||typeof raw!=="object")return null;
 const r=raw as Record<string,unknown>;
 if(typeof r.enabled!=="boolean"||typeof r.published!=="boolean"||!Number.isSafeInteger(r.revision)||Number(r.revision)<0||
 !(r.public_id===null||typeof r.public_id==="string"&&publicProjectIdPattern.test(r.public_id))||
 typeof r.current_title!=="string"||typeof r.current_about!=="string"||!(r.published_title===null||typeof r.published_title==="string")||!(r.published_about===null||typeof r.published_about==="string")||!validBadge(r.current_badge)||!validBadge(r.published_badge))return null;
 if(r.published){
  if(typeof r.published_title!=="string"||typeof r.published_about!=="string"||!canPublishProjectIdentity(r.published_title,r.published_about)||r.enabled&&r.public_id===null||!r.enabled&&r.public_id!==null)return null;
 }else if(r.public_id!==null||r.published_title!==null||r.published_about!==null||r.published_badge!==null)return null;
 return {enabled:r.enabled,published:r.published,publicId:r.public_id,revision:Number(r.revision),currentTitle:r.current_title,currentAbout:r.current_about,currentBadge:badge(r.current_badge),publishedTitle:r.published_title,publishedAbout:r.published_about,publishedBadge:badge(r.published_badge)};
}
