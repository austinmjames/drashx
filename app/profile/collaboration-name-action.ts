"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { currentUser } from "@/lib/supabase/server";
import { collaborationName } from "@/lib/collaboration-identity";
export async function saveCollaborationName(form:FormData){
 const {supabase,user}=await currentUser();if(!supabase||!user)redirect("/login?next=/profile");
 const name=collaborationName(form.get("collaboration_name")),revision=form.get("revision");
 if(!name||typeof revision!=="string"||!/^\d{1,15}$/.test(revision))redirect("/profile?error=collaboration-name");
 const result=await supabase.from("profiles").update({collaboration_name:name}).eq("id",user.id).eq("collaboration_revision",Number(revision)).select("id").maybeSingle();
 if(result.error||!result.data)redirect("/profile?error=collaboration-stale");
 revalidatePath("/projects","layout"); revalidatePath("/profile"); redirect("/profile?collaborationSaved=1");
}
