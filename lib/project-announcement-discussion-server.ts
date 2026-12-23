import "server-only";
import {cache} from "react";
import {currentUser} from "@/lib/supabase/server";
import {decodeDiscussionSummaries,discussionUuid,decodeCommunityActivitySummary} from "./project-announcement-discussion";
export const readProjectDiscussionSummaries=cache(async(publicId:string)=>{
 if(!discussionUuid(publicId))return null;
 const {supabase}=await currentUser();if(!supabase)return null;
 const result=await supabase.rpc("read_project_announcement_discussion_summaries",{p_public_id:publicId});
 return result.error?null:decodeDiscussionSummaries(result.data);
});
export const readProjectActivitySummary=cache(async()=>{
 const {supabase,user}=await currentUser();if(!supabase||!user)return null;
 const result=await supabase.rpc("project_community_activity_summary");
 return result.error?null:decodeCommunityActivitySummary(result.data);
});
