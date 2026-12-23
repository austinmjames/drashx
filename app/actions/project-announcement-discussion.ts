"use server";
import {currentUser} from "@/lib/supabase/server";
import {decodeDiscussionPage,decodeDiscussionSummary,discussionUuid,discussionCursor,discussionBody} from "@/lib/project-announcement-discussion";
import {revalidatePath} from "next/cache";
export async function readAnnouncementComments(publicId:string,post:string,before:string|null=null,beforeId:string|null=null){
 if(!discussionUuid(publicId)||!discussionUuid(post)||!discussionCursor(before,beforeId))return null;
 const {supabase}=await currentUser();if(!supabase)return null;
 const result=await supabase.rpc("read_project_announcement_comments",{p_public_id:publicId,p_post:post,p_before:before,p_before_id:beforeId,p_limit:15});
 return result.error?null:decodeDiscussionPage(result.data,post);
}
export async function setAnnouncementLike(publicId:string,post:string,liked:boolean){
 if(!discussionUuid(publicId)||!discussionUuid(post)||typeof liked!=="boolean")return null;
 const {supabase,user}=await currentUser();if(!supabase||!user)return null;
 const result=await supabase.rpc("set_project_announcement_like",{p_public_id:publicId,p_post:post,p_liked:liked});
 const summary=result.error?null:decodeDiscussionSummary(result.data);
 if(!summary||summary.id!==post)return null;
 return summary;
}
export async function writeAnnouncementComment(publicId:string,post:string,id:string,revision:number,mode:"create"|"edit"|"delete",body:string,consent:boolean,parent:string|null=null){
 if(parent!==null&&!discussionUuid(parent)||!discussionUuid(publicId)||!discussionUuid(post)||!discussionUuid(id)||!Number.isSafeInteger(revision)||revision<0||!["create","edit","delete"].includes(mode)||typeof consent!=="boolean"||mode!=="delete"&&(!consent||!discussionBody(body)))return false;
 const {supabase,user}=await currentUser();if(!supabase||!user)return false;
 const result=await supabase.rpc("set_project_announcement_comment_reply",{p_public_id:publicId,p_post:post,p_comment:id,p_revision:revision,p_mode:mode,p_body:mode==="delete"?"":discussionBody(body),p_consent:consent,p_parent:parent});
 if(result.error||result.data!==true)return false;
 revalidatePath("/review");revalidatePath("/review/project-updates");return true;
}
