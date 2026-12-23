import { type MentionTarget } from "./personal-review";
import {parseAvatarSelection,type AvatarSelection} from "./avatar-selection";
import { avatarIcons } from "./avatar-options";
export function collaborationName(value:unknown):string|null {
 if(typeof value!=="string")return null;
 const name=value.trim().replace(/\s+/gu," ");
 return name&&[...name].length<=80&&!/[\p{Cc}\p{Cf}]/u.test(name)?name:null;
}
export function registrationAvatar(value:unknown):string|null {
 return typeof value==="string"&&value!=="letter"&&(avatarIcons as readonly string[]).includes(value)?value:null;
}
export function memberNames(data:unknown):Map<string,string>{
 const names=new Map<string,string>();
 if(Array.isArray(data))for(const row of data){const name=collaborationName(row?.display_name);if(name&&typeof row?.user_id==="string")names.set(row.user_id,name);}
 return names;
}

export function memberAvatars(data:unknown):Map<string,AvatarSelection>{
 const result=new Map<string,AvatarSelection>();
 if(Array.isArray(data))for(const row of data){const style=parseAvatarSelection(row?.avatar_style);if(style&&typeof row?.user_id==="string")result.set(row.user_id,style);}
 return result;
}
export function enrichMentionCandidates(candidates:readonly MentionTarget[],names:Map<string,string>,avatars:Map<string,AvatarSelection>):MentionTarget[]{
 return candidates.map(row=>({...row,display_name:names.get(row.user_id),avatar_style:avatars.get(row.user_id)??null}));
}
