import {publicProjectIdPattern} from "./public-project-publication";
export const discussionUuid=(v:unknown):v is string=>typeof v==="string"&&publicProjectIdPattern.test(v);
const count=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
const date=(v:unknown):v is string=>typeof v==="string"&&v.length<=40&&Number.isFinite(Date.parse(v));
const label=(v:unknown,max:number):v is string=>typeof v==="string"&&!!v.trim()&&[...v].length<=max;
export const publicHandle=(v:unknown):v is string=>typeof v==="string"&&/^[a-z][a-z0-9-]{2,29}$/.test(v);
export type DiscussionSummary={id:string;likeCount:number;commentCount:number;liked:boolean;canInteract:boolean};
export type AnnouncementComment={id:string;body:string;createdAt:string;updatedAt:string;revision:number;name:string;handle:string|null;contributor:boolean;isMine:boolean;canEdit:boolean;canDelete:boolean;parentId:string|null;depth:number;replyToName:string|null};
export type DiscussionPage={comments:AnnouncementComment[];summary:DiscussionSummary};
export type CommunityEvent={id:string;kind:"update"|"comment";publicId:string;announcementId:string;projectTitle:string;announcementTitle:string;createdAt:string;readAt:string|null};
export type CommunityEventsPage={items:CommunityEvent[];unread:number};
export function decodeDiscussionSummary(raw:unknown):DiscussionSummary|null{
 if(!raw||typeof raw!=="object")return null;
 const r=raw as Record<string,unknown>;
 return discussionUuid(r.id)&&count(r.like_count)&&count(r.comment_count)&&typeof r.liked==="boolean"&&typeof r.can_interact==="boolean"?{id:r.id,likeCount:r.like_count,commentCount:r.comment_count,liked:r.liked,canInteract:r.can_interact}:null;
}
export function decodeDiscussionSummaries(raw:unknown):Record<string,DiscussionSummary>|null{
 if(!Array.isArray(raw)||raw.length>50)return null;
 const entries:Record<string,DiscussionSummary>={};
 for(const row of raw){const summary=decodeDiscussionSummary(row);if(!summary||Object.hasOwn(entries,summary.id))return null;entries[summary.id]=summary;}
 return entries;
}
export function decodeDiscussionPage(raw:unknown,expectedId:string):DiscussionPage|null{
 if(!raw||typeof raw!=="object")return null;
 const r=raw as Record<string,unknown>,summary=decodeDiscussionSummary(r.summary);
 if(!summary||summary.id!==expectedId||!Array.isArray(r.comments)||r.comments.length>26)return null;
 const comments:AnnouncementComment[]=[];
 for(const c of r.comments){
  if(!c||!discussionUuid(c.id)||!label(c.body,2000)||!date(c.created_at)||!date(c.updated_at)||!count(c.revision)||c.revision<1||!label(c.name,100)||!(c.handle===null||publicHandle(c.handle))||
   typeof c.contributor!=="boolean"||typeof c.is_mine!=="boolean"||typeof c.can_edit!=="boolean"||typeof c.can_delete!=="boolean"||c.can_edit&&!c.is_mine||comments.some(x=>x.id===c.id))return null;
  const parentId=c.parent_id??null,depth=c.depth??0,replyToName=c.reply_to_name??null;
  if(!count(depth)||depth>3||(depth===0?(parentId!==null||replyToName!==null):(!discussionUuid(parentId)||!label(replyToName,100))))return null;
  comments.push({parentId,depth,replyToName,id:c.id,body:c.body,createdAt:c.created_at,updatedAt:c.updated_at,revision:c.revision,name:c.name,handle:c.handle,contributor:c.contributor,isMine:c.is_mine,canEdit:c.can_edit,canDelete:c.can_delete});
 }
 return {comments,summary};
}
export type CommunityActivitySummary={enabled:boolean;unread:number;following?:{enabled:true;unread:number}};
export function decodeCommunityActivitySummary(raw:unknown):CommunityActivitySummary|null{
 if(!raw||typeof raw!=="object")return null;
 const r=raw as Record<string,unknown>;
 if(typeof r.enabled!=="boolean"||!count(r.unread))return null;
 const summary:CommunityActivitySummary={enabled:r.enabled,unread:r.unread};
 if(r.following_enabled===true&&count(r.following_unread))summary.following={enabled:true,unread:r.following_unread};
 return summary;
}
export function decodeCommunityEvents(raw:unknown):CommunityEventsPage|null{
 if(!raw||typeof raw!=="object")return null;
 const r=raw as Record<string,unknown>;if(!Array.isArray(r.items)||r.items.length>51||!count(r.unread))return null;
 const items:CommunityEvent[]=[];
 for(const e of r.items){
  if(!e||!discussionUuid(e.id)||(e.kind!=="update"&&e.kind!=="comment")||!discussionUuid(e.public_id)||!discussionUuid(e.announcement_id)||!label(e.project_title,400)||!label(e.announcement_title,120)||!date(e.created_at)||!(e.read_at===null||date(e.read_at))||items.some(x=>x.id===e.id))return null;
  items.push({id:e.id,kind:e.kind,publicId:e.public_id,announcementId:e.announcement_id,projectTitle:e.project_title,announcementTitle:e.announcement_title,createdAt:e.created_at,readAt:e.read_at});
 }
 return {items,unread:r.unread};
}
export function discussionCursor(before:unknown,id:unknown):{before:string|null;id:string|null}|null{
 if(before==null&&id==null)return {before:null,id:null};
 return date(before)&&discussionUuid(id)?{before,id}:null;
}
export function discussionBody(raw:unknown):string|null{
 if(typeof raw!=="string")return null;const text=raw.trim();
 return text&&[...text].length<=2000&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/u.test(text)?text:null;
}
export function communityEventTarget(raw:unknown):string|null{
 if(!raw||typeof raw!=="object")return null;const r=raw as Record<string,unknown>;
 return discussionUuid(r.public_id)&&discussionUuid(r.announcement_id)?"/published-projects/"+r.public_id+"?discussion="+r.announcement_id+"#announcement-"+r.announcement_id:null;
}

/** Keep available ancestors above their replies, retaining the RPC's cursor order separately. */
export function orderDiscussionComments(comments:AnnouncementComment[]){
 const map=new Map(comments.map(c=>[c.id,c])), out:AnnouncementComment[]=[], seen=new Set<string>();
 function visit(c:AnnouncementComment){if(seen.has(c.id))return;seen.add(c.id);const parent=c.parentId?map.get(c.parentId):null;if(parent)visit(parent);out.push(c);}
 comments.forEach(visit);return out;
}
