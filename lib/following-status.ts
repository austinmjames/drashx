import { discussionUuid, publicHandle } from "./project-announcement-discussion";
export type FollowingStatusEvent={id:string;handle:string;name:string;status:string;createdAt:string;readAt:string|null};
export type FollowingStatusPage={items:FollowingStatusEvent[];unread:number};
const date=(v:unknown):v is string=>typeof v==="string"&&v.length<=40&&Number.isFinite(Date.parse(v));
const label=(v:unknown,max:number):v is string=>typeof v==="string"&&!!v.trim()&&[...v].length<=max;
export function decodeFollowingStatusPage(raw:unknown):FollowingStatusPage|null{
 if(!raw||typeof raw!=="object")return null;
 const r=raw as Record<string,unknown>;
 if(!Array.isArray(r.items)||r.items.length>51||typeof r.unread!=="number"||!Number.isSafeInteger(r.unread)||r.unread<0)return null;
 const items:FollowingStatusEvent[]=[];
 for(const e of r.items){
  if(!e||!discussionUuid(e.id)||!publicHandle(e.handle)||!label(e.name,100)||!label(e.status,160)||!date(e.created_at)
   ||!(e.read_at===null||date(e.read_at))||items.some(x=>x.id===e.id))return null;
  items.push({id:e.id,handle:e.handle,name:e.name,status:e.status,createdAt:e.created_at,readAt:e.read_at});
 }
 return {items,unread:r.unread};
}
export function followingStatusTarget(raw:unknown):string|null{
 if(!raw||typeof raw!=="object")return null;
 const handle=(raw as Record<string,unknown>).handle;
 return publicHandle(handle)?"/people/"+handle:null;
}
