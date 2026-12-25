import { parseAvatarSelection,type AvatarSelection } from "./avatar-selection";
import { usernameShape } from "./username-status";
export type IdentityCard = {username:string;name:string;status:string;avatar:AvatarSelection|null;image:string|null;profileAccessible:boolean;self:boolean;sharedProjects:number|null;following:boolean;mutual:boolean;canFollow:boolean;canBlock:boolean;blockedByMe:boolean;guest?:boolean;messageHref?:string|null};
export function identityCardHandle(value:unknown):string|null {
 if(typeof value!=="string")return null;const handle=value.startsWith("@")?value.slice(1):value;
 return usernameShape.test(handle)?handle:null;
}
export function decodeIdentityCard(value:unknown):IdentityCard|null {
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const r=value as Record<string,unknown>,username=identityCardHandle(r.username);
 if(!username||typeof r.display_name!=="string"||!r.display_name.trim()||[...r.display_name].length>120||typeof r.status!=="string"||[...r.status].length>500)return null;
 for(const k of ["profile_accessible","self","following","mutual","can_follow","can_block","blocked_by_me"])if(typeof r[k]!=="boolean")return null;
 if(r.shared_projects!==null&&(!Number.isSafeInteger(r.shared_projects)||Number(r.shared_projects)<0))return null;
 if(r.mutual&&!r.following||r.self&&(r.can_follow||r.can_block||r.following||r.blocked_by_me)||r.blocked_by_me&&(r.following||r.can_follow||r.shared_projects!==null||r.profile_accessible))return null;
 const image=typeof r.image_data==="string"&&r.image_data.length<=1_000_000&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(r.image_data)?r.image_data:null;
 return {username,name:r.display_name,status:r.status,avatar:parseAvatarSelection(r.avatar_style),image,profileAccessible:r.profile_accessible as boolean,self:r.self as boolean,sharedProjects:r.shared_projects as number|null,following:r.following as boolean,mutual:r.mutual as boolean,canFollow:r.can_follow as boolean,canBlock:r.can_block as boolean,blockedByMe:r.blocked_by_me as boolean};
}

/** Only an exact known member handle is interactive. Stored mentions keep
 * their immutable account association even if the person changes username. */
export function identityMentionSegments(body:string,candidates:readonly {user_id:string;label:string}[],stored:readonly {user_id:string;label:string}[]=[]){
 const handles=new Map(candidates.flatMap(item=>{const handle=identityCardHandle(item.label);return handle?[[item.label,handle] as const]:[];}));
 for(const target of stored){const current=candidates.find(item=>item.user_id===target.user_id);const handle=identityCardHandle(current?.label);if(handle)handles.set(target.label,handle);else handles.delete(target.label);}
 const segments:{text:string;handle?:string}[]=[];let start=0;
 for(const match of body.matchAll(/(?<![\p{L}\p{N}_@])@[a-z][a-z0-9-]{2,29}(?![a-z0-9-])/gu)){
  const handle=handles.get(match[0]);if(!handle)continue;
  if(match.index>start)segments.push({text:body.slice(start,match.index)});
  segments.push({text:match[0],handle});start=match.index+match[0].length;
 }
 if(start<body.length)segments.push({text:body.slice(start)});
 return segments;
}
