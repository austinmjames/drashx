import "server-only";
import {cache} from "react";
import {loadAccountShell} from "@/lib/account-shell";
import {projectBrowseTraditions} from "@/lib/project-browse-tradition-server";
import {currentWorkspaceProject} from "@/lib/project-resume";
import {currentUser} from "@/lib/supabase/server";
import {openingTradition} from "@/lib/timeline-religion";

const chosen=["Jewish","Christian","Islamic","Latter-day Saint"] as const;
/** The religion the signed-in person chose for themselves, or "" when they have not, or it cannot be read. */
export const ownTradition=cache(async():Promise<string>=>{
 const [account,{supabase,user}]=await Promise.all([loadAccountShell(),currentUser()]);
 if(!account.signedIn||!supabase||!user)return "";
 const {data}=await supabase.from("public_profile_drafts").select("religion,denomination").eq("user_id",user.id).maybeSingle();
 return openingTradition({religion:data?.religion,denomination:data?.denomination,legacy:account.religion},chosen);
});

/** Reads only the signed-in person's own choices. Anything that cannot be read counts as not chosen. */
export async function loadOpeningTradition(available:readonly string[],/** The open project. Without it, the one last worked in. */slug?:string):Promise<string>{
 const [account,{supabase,user}]=await Promise.all([loadAccountShell(),currentUser()]);
 if(!account.signedIn||!supabase||!user)return "";
 const [project,own]=await Promise.all([
  (slug?Promise.resolve(slug):currentWorkspaceProject().then(project=>project?.slug)).then(async own=>own?(await projectBrowseTraditions(supabase,[own]) as Record<string,string>)[own]:null),
  ownTradition(),
 ]);
 return openingTradition({project,religion:own},available);
}
