import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cache } from "react";
import { currentUser } from "@/lib/supabase/server";
import { safeInviteCount } from "./project-invitations";
import { inviteMailConfig, parseMailReservation, sendProjectInviteEmail, type MailResult } from "./project-invite-mail";
export async function deliverProjectInvite(supabase:SupabaseClient,projectId:number,inviteId:number):Promise<MailResult>{
  const config=inviteMailConfig(process.env);
  if(!config)return "unconfirmed";
  const result=await supabase.rpc("reserve_project_invitation_email",{p_project:projectId,p_invite:inviteId});
  const reservation=result.error?null:parseMailReservation(result.data);
  return reservation?sendProjectInviteEmail(config,reservation):"unconfirmed";
}
/** One request-scoped count, separate from the project-scoped review queue. */
export const currentProjectInvitationCount=cache(async():Promise<number>=>{
  const {supabase,user}=await currentUser();if(!supabase||!user)return 0;
  const result=await supabase.rpc("my_project_invitation_count");
  return result.error?0:safeInviteCount(result.data);
});
