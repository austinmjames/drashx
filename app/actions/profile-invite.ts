"use server";

import { revalidatePath } from "next/cache";
import { isProjectAccessSchemaMissing, parseProjectAccess } from "@/lib/project-access";
import { parseInviteIdentity } from "@/lib/project-invitations";
import { currentUser } from "@/lib/supabase/server";

const failed="The invitation could not be sent. Try again.";

/** Invites the person whose public profile is open. The database checks ownership, blocks and limits again. */
export async function inviteProfileToProject(handle:string,formData:FormData):Promise<{ok:true}|{ok:false;error:string}>{
  const identity=parseInviteIdentity("@"+handle),slug=formData.get("project");
  if(identity?.kind!=="username"||typeof slug!=="string"||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))return {ok:false,error:failed};
  const {supabase,user}=await currentUser();
  if(!supabase||!user)return {ok:false,error:"Sign in again to send this invitation."};
  const access=parseProjectAccess(formData,{allowAdmin:true});
  if(!access)return {ok:false,error:"Choose what this person can do."};
  const {data:project}=await supabase.from("projects").select("id,owner_id").eq("slug",slug).maybeSingle();
  if(!project||project.owner_id!==user.id)return {ok:false,error:"Only the project owner can invite people."};
  const {data,error}=await supabase.rpc("request_username_project_invite",{p_project:project.id,p_username:identity.value,p_access:access.access_level,p_permissions:access.permissions});
  if(error||data!==true)return {ok:false,error:error?.code==="54000"?"You have sent many invitations today. Try again tomorrow.":isProjectAccessSchemaMissing(error)?"Invitations are not available right now.":failed};
  revalidatePath(`/projects/${slug}`);
  return {ok:true};
}
