"use server";
import {currentUser} from "@/lib/supabase/server";
import {projectMilestoneKinds,type ProjectMilestoneKind} from "@/lib/project-milestones";

export async function saveProjectMilestonePreference(projectId:number,kind:ProjectMilestoneKind,dismiss:boolean):Promise<boolean>{
  if(!Number.isSafeInteger(projectId)||projectId<1||!projectMilestoneKinds.includes(kind)||typeof dismiss!=="boolean") return false;
  const {supabase,user}=await currentUser();
  if(!supabase||!user)return false;
  const {data,error}=await supabase.rpc("set_my_project_milestone_preference",{p_project:projectId,p_milestone:kind,p_dismiss:dismiss});
  return !error&&data===true;
}
