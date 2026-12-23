"use server";
import {currentUser} from "@/lib/supabase/server";
import {communityEventTarget,discussionUuid} from "@/lib/project-announcement-discussion";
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
