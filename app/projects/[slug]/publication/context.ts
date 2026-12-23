import "server-only";
import {notFound,redirect} from "next/navigation";
import {currentUser} from "@/lib/supabase/server";
import {loadProjectMembership} from "@/lib/project-membership";
export async function publicationContext(slug:string){
 const {supabase,user}=await currentUser();if(!supabase||!user)redirect("/login?next=/projects/"+encodeURIComponent(slug)+"/publication");
 const {data:project}=await supabase.from("projects").select("id,slug,title,owner_id").eq("slug",slug).maybeSingle();
 if(!project)notFound();
 const {membership}=await loadProjectMembership(supabase,project.id,user.id);if(!membership)notFound();
 return {supabase,user,project};
}
