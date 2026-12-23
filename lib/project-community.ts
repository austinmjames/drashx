import {publicProjectIdPattern} from './public-project-publication';
export type Announcement={id:string;title:string;body:string;updated_at:string;revision?:number;active?:boolean};
export type PublicCommunity={announcements:Announcement[];can_follow:boolean;following:boolean};
export type ManagedCommunity={announcements:Announcement[];published:boolean};
function entries(raw:unknown,managed:boolean):Announcement[]|null {
 if(!Array.isArray(raw)||raw.length>50)return null;
 const result:Announcement[]=[];
 for(const x of raw){if(!x||typeof x.id!=='string'||!publicProjectIdPattern.test(x.id)||typeof x.title!=='string'||!x.title.trim()||[...x.title].length>120||typeof x.body!=='string'||!x.body.trim()||[...x.body].length>2000||typeof x.updated_at!=='string'||!Number.isFinite(Date.parse(x.updated_at)))return null;
 if(managed&&(!Number.isSafeInteger(x.revision)||x.revision<1||typeof x.active!=='boolean'))return null;
 result.push({id:x.id,title:x.title,body:x.body,updated_at:x.updated_at,...(managed?{revision:x.revision,active:x.active}:{})});}return result.sort((a,b)=>Date.parse(b.updated_at)-Date.parse(a.updated_at));
}
export function decodePublicCommunity(raw:unknown):PublicCommunity|null{if(!raw||typeof raw!=='object')return null;const x=raw as Record<string,unknown>,announcements=entries(x.announcements,false);return announcements&&typeof x.can_follow==='boolean'&&typeof x.following==='boolean'?{announcements,can_follow:x.can_follow,following:x.following}:null;}
export function decodeManagedCommunity(raw:unknown):ManagedCommunity|null{if(!raw||typeof raw!=='object')return null;const x=raw as Record<string,unknown>,announcements=entries(x.announcements,true);return announcements&&typeof x.published==='boolean'?{announcements,published:x.published}:null;}
