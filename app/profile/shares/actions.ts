"use server";
import {redirect} from "next/navigation";
import {currentUser} from "@/lib/supabase/server";
import {decodeManagedLinkShares} from "@/lib/link-share";
import {isPublicWorkId} from "@/lib/public-work-publication";
export async function withdrawOwnLink(form:FormData){
 const {supabase,user}=await currentUser();if(!supabase||!user)redirect("/login?next=/profile/shares");
 const id=form.get("id"),revision=Number(form.get("revision"));
 if(!isPublicWorkId(id)||!Number.isSafeInteger(revision)||revision<1)redirect("/profile/shares?error=1");
 const current=await supabase.rpc("my_link_shares");
 if(current.error||!decodeManagedLinkShares(current.data).some(share=>share.id===id&&share.revision===revision&&share.state!=="withdrawn"))redirect("/profile/shares?error=1");
 const r=await supabase.rpc("withdraw_link_share",{p_id:id,p_revision:revision});
 redirect("/profile/shares"+(!r.error&&r.data===true?"?saved=1":"?error=1"));
}
