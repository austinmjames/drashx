"use server";
import {currentUser} from "@/lib/supabase/server";
import {communityEventTarget,discussionUuid} from "@/lib/project-announcement-discussion";
import {followingStatusTarget} from "@/lib/following-status";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
export async function openCommunityNotification(form:FormData){
 const {supabase,user}=await currentUser();if(!supabase||!user)redirect("/login?next=/review/project-updates");
 const id=form.get("event");if(!discussionUuid(id))redirect("/review/project-updates?notice=unavailable");
 const result=await supabase.rpc("open_project_community_notification",{p_id:id});
 const target=result.error?null:communityEventTarget(result.data);
 if(!target)redirect("/review/project-updates?notice=unavailable");
 revalidatePath("/review/project-updates");revalidatePath("/review");redirect(target);
}

export async function openFollowingStatusNotification(form:FormData){
 const path="/review/project-updates?view=following";
 const {supabase,user}=await currentUser();if(!supabase||!user)redirect("/login?next="+encodeURIComponent(path));
 const id=form.get("event");if(!discussionUuid(id))redirect(path+"&notice=unavailable");
 const result=await supabase.rpc("open_following_status_notification",{p_id:id});
 const target=result.error?null:followingStatusTarget(result.data);
 if(!target)redirect(path+"&notice=unavailable");
 revalidatePath("/review/project-updates");revalidatePath("/review");redirect(target);
}
