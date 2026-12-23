"use server";
import { currentUser } from "@/lib/supabase/server";
import { normalizePublicationRole,parsePublicationCredit } from "@/lib/publication-credits";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function savePublicationCredit(form:FormData){
 const {supabase,user}=await currentUser();if(!supabase||!user)redirect("/login?next=/profile/credits");
 const raw=form.get("credit"),revision=form.get("revision");
 const withdraw=form.get("mode")==="withdraw";
 const credit=withdraw?"":typeof raw==="string"?raw.trim().replace(/\s+/gu," "):null;
 if(credit===null||[...credit].length>80||/[\p{Cc}\p{Cf}]/u.test(credit)||typeof revision!=="string"||!/^\d{1,15}$/.test(revision))redirect("/profile/credits?error=credit-invalid");
 const preferences=form.get("preferences")==="1"&&!withdraw;
 const d=normalizePublicationRole(form.get("default_role")??""),c=normalizePublicationRole(form.get("custom_role")??"");
 if(preferences&&(d===null||c===null))redirect("/profile/credits?error=credit-invalid");
 const saved=preferences
  ?await supabase.rpc("set_my_publication_credit_preferences",{p_use_name:form.get("use_name")==="1",p_credit:credit,p_allow_username:form.has("allow_username"),p_default_role:d,p_custom_role:c,p_revision:Number(revision)})
  :await supabase.rpc("set_my_publication_credit",{p_credit:credit,p_allow_username:!withdraw&&form.has("allow_username"),p_revision:Number(revision)});
 if(saved.error||!parsePublicationCredit(saved.data))redirect("/profile/credits?error=credit-stale");
 revalidatePath("/profile");revalidatePath("/profile/credits");revalidatePath("/projects","layout");
 redirect("/profile/credits?creditSaved=1");
}
