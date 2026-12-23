import { discussionUuid } from "./project-announcement-discussion";
export type CommunityIntent={nonce:string;publicId:string;action:"follow"|"like"|"comment"|"reply";post:string|null;parent:string|null};
export function parseCommunityIntent(raw:unknown):CommunityIntent|null{
 if(!raw||typeof raw!=="object")return null;
 const x=raw as Record<string,unknown>;
 if(!discussionUuid(x.nonce)||!discussionUuid(x.publicId)||typeof x.action!=="string"||!["follow","like","comment","reply"].includes(x.action))return null;
 const action=x.action as CommunityIntent["action"];
 if(action==="follow"?x.post!==null:!discussionUuid(x.post))return null;
 if(action==="reply"?!discussionUuid(x.parent):x.parent!==null)return null;
 return {nonce:x.nonce,publicId:x.publicId,action,post:x.post as string|null,parent:x.parent as string|null};
}
export function communityIntentTarget(i:CommunityIntent,failed=false){
 const p="/published-projects/"+i.publicId;
 const query=new URLSearchParams();
 if(i.post)query.set("discussion",i.post);
 if(i.action==="comment"||i.action==="reply")query.set("compose","1");
 if(i.parent)query.set("reply",i.parent);
 if(failed)query.set("interaction","failed");
 return p+(query.size?"?"+query:"")+(i.post?"#announcement-"+i.post:"");
}
