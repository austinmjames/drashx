"use server";
import { currentUser } from "@/lib/supabase/server";
import { normalizePublicationRole } from "@/lib/publication-credits";
import { isProjectCreditMode,normalizeCreditChoice } from "@/lib/project-credit-choices";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
export async function saveProjectCreditChoice(form:FormData){
 const {supabase,user}=await currentUser();if(!supabase||!user)redirect("/login?next=/profile");
 const rawProject=form.get("projectId"),rev=form.get("revision"),mode=form.get("mode");
 const credit=normalizeCreditChoice(form.get("credit")??"");
 if(typeof rawProject!=="string"||!/^\d{1,15}$/.test(rawProject)||Number(rawProject)<1||typeof rev!=="string"||!/^\d{1,15}$/.test(rev)||!isProjectCreditMode(mode)||credit===null||(mode==="custom"&&!credit))redirect("/profile?error=project-credit-invalid");
 const role=normalizePublicationRole(form.get("credit_role")??"");
 if(role===null)redirect("/profile?error=project-credit-invalid");
 const args={p_project:Number(rawProject),p_mode:mode,p_credit:mode==="custom"?credit:"",p_revision:Number(rev)};
 const result=form.get("preferences")==="1"
  ?await supabase.rpc("set_my_project_credit_preferences",{...args,p_role:role})
  :await supabase.rpc("set_my_project_credit_choice",args);
 if(result.error||result.data!==true)redirect("/profile?error=project-credit-stale");
 revalidatePath("/profile");revalidatePath("/projects","layout");redirect("/profile?projectCreditSaved=1");
}
