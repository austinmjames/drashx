"use server";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { isPublicWorkId } from "@/lib/public-work-publication";
export async function withdrawOwnWork(form:FormData){
 const {supabase,user}=await currentUser();if(!supabase||!user)redirect("/login?next=/profile/publications");
 const id=form.get("id"),rev=Number(form.get("revision"));
 if(!isPublicWorkId(id)||!Number.isSafeInteger(rev)||rev<1)redirect("/profile/publications?error=1");
 const result=await supabase.rpc("withdraw_work_publication",{p_public_id:id,p_revision:rev});
 redirect("/profile/publications?"+(!result.error&&result.data===true?"saved":"error")+"=1");
}
