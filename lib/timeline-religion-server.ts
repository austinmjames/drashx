import "server-only";
import {loadAccountShell} from "@/lib/account-shell";
import {projectBrowseTraditions} from "@/lib/project-browse-tradition-server";
import {currentProjectResume} from "@/lib/project-resume";
import {currentUser} from "@/lib/supabase/server";
import {openingTradition} from "@/lib/timeline-religion";

/** Reads only the signed-in person's own choices. Anything that cannot be read counts as not chosen. */
export async function loadOpeningTradition(available:readonly string[]):Promise<string>{
 const [account,{supabase,user}]=await Promise.all([loadAccountShell(),currentUser()]);
 if(!account.signedIn||!supabase||!user)return "";
 const [project,own]=await Promise.all([
  currentProjectResume().then(async resume=>resume?(await projectBrowseTraditions(supabase,[resume.project.slug]) as Record<string,string>)[resume.project.slug]:null),
  supabase.from("public_profile_drafts").select("religion,denomination").eq("user_id",user.id).maybeSingle(),
 ]);
 return openingTradition({project,religion:own.data?.religion,denomination:own.data?.denomination,legacy:account.religion},available);
}
