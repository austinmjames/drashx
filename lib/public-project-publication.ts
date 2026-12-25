import {decodeScopeSnapshot,type ScopeSnapshot} from "./project-public-scope";
import {projectSupportUrl} from "./project-support";
import { parseProjectBadge,type ProjectBadgeStyle } from "./project-badge";
export const publicProjectIdPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const privateProjectPreviewPath="/published-projects/private";
export function publicProjectPath(id:string){return publicProjectIdPattern.test(id)?"/published-projects/"+id:null;}
export type ProjectPublicProgress={verses:number;commentary:number;articles:number};
export type PublishedProject={publicId:string;title:string;about:string;badge:ProjectBadgeStyle|null;startDate:string|null;collaboratorCount:number|null;progress:ProjectPublicProgress|null;showPublicWorks:boolean;supportUrl?:string;scopeSummary?:ScopeSnapshot};
export type ProjectPublicationState={enabled:boolean;published:boolean;publicId:string|null;revision:number;currentTitle:string;currentAbout:string;currentBadge:ProjectBadgeStyle|null;
 /** The badge from before the current icon maker, handed back unread: publishing checks that it has not changed. */
 earlierBadge:unknown;currentStartDate:string|null;currentCollaboratorCount:number|null;currentProgress:ProjectPublicProgress|null;publishedTitle:string|null;publishedAbout:string|null;publishedBadge:ProjectBadgeStyle|null;publishedStartDate:string|null;publishedCollaboratorCount:number|null;publishedProgress:ProjectPublicProgress|null;showPublicWorks:boolean;detailsReady:boolean;iconRefreshReady?:boolean;identityAutoSync?:boolean};
function badge(value:unknown):ProjectBadgeStyle|null{return value&&typeof value==="object"&&!Array.isArray(value)?parseProjectBadge(value as Record<string,unknown>):null;}
function validBadge(value:unknown):boolean{return value===null||!!badge(value);}
export function canPublishProjectIdentity(title:string,about:string){return [...title.trim()].length>=1&&[...title.trim()].length<=200&&[...about].length<=2000;}
function validDate(value:unknown):value is string{
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const date=new Date(value+"T00:00:00Z");return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
}
function count(value:unknown):value is number{return typeof value==="number"&&Number.isSafeInteger(value)&&value>=0;}
export function decodeProjectPublicProgress(raw:unknown):ProjectPublicProgress|null{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const {verses,commentary,articles}=raw as Record<string,unknown>;
 return count(verses)&&count(commentary)&&count(articles)?{verses,commentary,articles}:null;
}
function dateOrNull(value:unknown){return value==null||validDate(value);}
function countOrNull(value:unknown){return value==null||count(value);}
function progressOrNull(value:unknown){return value==null||decodeProjectPublicProgress(value)!==null;}
function isOptionalBoolean(value:unknown){return value===undefined||typeof value==="boolean";}

export function decodePublishedProject(raw:unknown):PublishedProject|null{
 if(!raw||typeof raw!=="object")return null;
 const r=raw as Record<string,unknown>;
 if(typeof r.public_id!=="string"||!publicProjectIdPattern.test(r.public_id)||typeof r.title!=="string"||!r.title.trim()||r.title.length>400||typeof r.about!=="string"||!canPublishProjectIdentity(r.title,r.about)||!validBadge(r.icon)
 ||!dateOrNull(r.start_date)||!countOrNull(r.collaborator_count)||!progressOrNull(r.progress)||!isOptionalBoolean(r.show_public_works))return null;
 // Older snapshots must not acquire new metadata or optional works by default.
 return {publicId:r.public_id,title:r.title,about:r.about,badge:badge(r.icon),startDate:validDate(r.start_date)?r.start_date:null,collaboratorCount:count(r.collaborator_count)?r.collaborator_count:null,progress:decodeProjectPublicProgress(r.progress),showPublicWorks:r.show_public_works===true,...(projectSupportUrl(r.support_url)?{supportUrl:projectSupportUrl(r.support_url)!}:{}),...(decodeScopeSnapshot(r.scope_summary)?{scopeSummary:decodeScopeSnapshot(r.scope_summary)!}:{})};
}
export function decodeProjectPublication(raw:unknown):ProjectPublicationState|null{
 if(!raw||typeof raw!=="object")return null;
 const r=raw as Record<string,unknown>;
 if(typeof r.enabled!=="boolean"||typeof r.published!=="boolean"||!Number.isSafeInteger(r.revision)||Number(r.revision)<0||
 !(r.public_id===null||typeof r.public_id==="string"&&publicProjectIdPattern.test(r.public_id))||
 typeof r.current_title!=="string"||typeof r.current_about!=="string"||!(r.published_title===null||typeof r.published_title==="string")||!(r.published_about===null||typeof r.published_about==="string")||!validBadge(r.current_icon)||!validBadge(r.published_icon)
 ||!dateOrNull(r.current_start_date)||!countOrNull(r.current_collaborator_count)||!progressOrNull(r.current_progress)
 ||!dateOrNull(r.published_start_date)||!countOrNull(r.published_collaborator_count)||!progressOrNull(r.published_progress)||!isOptionalBoolean(r.show_public_works)||!isOptionalBoolean(r.icon_refresh_ready)||!isOptionalBoolean(r.identity_auto_sync))return null;
 const detailsReady=validDate(r.current_start_date)&&count(r.current_collaborator_count)&&decodeProjectPublicProgress(r.current_progress)!==null;
 if(!r.enabled&&r.public_id!==null)return null;
 if(r.published){
  if(typeof r.published_title!=="string"||typeof r.published_about!=="string"||!canPublishProjectIdentity(r.published_title,r.published_about)||r.enabled&&r.public_id===null)return null;
 }else if((r.public_id!==null&&!detailsReady)||r.published_title!==null||r.published_about!==null||r.published_icon!==null||r.published_start_date!=null||r.published_collaborator_count!=null||r.published_progress!=null||r.show_public_works===true)return null;
 return {enabled:r.enabled,published:r.published,publicId:r.public_id,revision:Number(r.revision),currentTitle:r.current_title,currentAbout:r.current_about,currentBadge:badge(r.current_icon),earlierBadge:r.current_badge??null,currentStartDate:validDate(r.current_start_date)?r.current_start_date:null,currentCollaboratorCount:count(r.current_collaborator_count)?r.current_collaborator_count:null,currentProgress:decodeProjectPublicProgress(r.current_progress),publishedTitle:r.published_title,publishedAbout:r.published_about,publishedBadge:badge(r.published_icon),publishedStartDate:validDate(r.published_start_date)?r.published_start_date:null,publishedCollaboratorCount:count(r.published_collaborator_count)?r.published_collaborator_count:null,publishedProgress:decodeProjectPublicProgress(r.published_progress),showPublicWorks:r.show_public_works===true,detailsReady,iconRefreshReady:r.icon_refresh_ready===true,identityAutoSync:r.identity_auto_sync===true};
}
export function publicProjectDate(value:string){return new Intl.DateTimeFormat("en",{dateStyle:"medium",timeZone:"UTC"}).format(new Date(value+"T00:00:00Z"));}


/** Snapshot differences are owner-only review cues; never substitute a
 * current private badge in the anonymous published-project response. */
export function publicProjectIconNeedsReview(value:ProjectPublicationState|null|undefined):boolean{
 return !!value?.published&&JSON.stringify(value.currentBadge)!==JSON.stringify(value.publishedBadge);
}
