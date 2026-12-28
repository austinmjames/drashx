import "server-only";
import type {SupabaseClient} from "@supabase/supabase-js";
import {projectAccessFor} from "@/lib/project-access";
import {loadOwnProjectMemberships} from "@/lib/project-membership";

export type EditableProject={id:number;slug:string;title:string};
/** Projects this person may add research to, by name. The database checks again when saving. Null when they could not be read. */
export async function loadEditableProjects(supabase:SupabaseClient,userId:string):Promise<EditableProject[]|null>{
 const ids=(await loadOwnProjectMemberships(supabase,userId)).filter(row=>projectAccessFor(row).canEditProject).map(row=>row.project_id);
 if(!ids.length)return [];
 const {data,error}=await supabase.from("projects").select("id,slug,title").in("id",ids).order("title").order("slug");
 return error?null:data??[];
}
