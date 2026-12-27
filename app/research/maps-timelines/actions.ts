"use server";
import {currentUser} from "@/lib/supabase/server";
import {loadEditableProjects,type EditableProject} from "@/lib/editable-projects-server";
import {alreadySaved} from "@/lib/map-draft";
import type {MapDocument,ProjectMap} from "@/lib/project-maps";

const enabled=()=>process.env.DRASHX_PROJECT_MAPS_ENABLED==="1";
export type MapProjects={state:"ready";projects:EditableProject[]}|{state:"signed-out"|"unavailable"};
/** Projects the signed-in person may add a map to. The database checks again when saving. */
export async function mapProjects():Promise<MapProjects>{
 if(!enabled())return {state:"unavailable"};
 const {supabase,user}=await currentUser();
 if(!supabase||!user)return {state:"signed-out"};
 const projects=await loadEditableProjects(supabase,user.id);
 if(!projects?.length)return projects?{state:"ready",projects}:{state:"unavailable"};
 const available=await supabase.rpc("project_maps_available",{p_project:projects[0].id});
 return available.data===true?{state:"ready",projects}:{state:"unavailable"};
}
export async function saveResearchMap(project:number,title:string,document:MapDocument):Promise<{error:string|null}>{
 const failed={error:"The map was not saved. Your places are still here; try again."};
 if(!enabled()||!Number.isSafeInteger(project)||project<1||typeof title!=="string"||!title.trim()||title.trim().length>120||!Array.isArray(document?.points)||!document.points.length)return failed;
 const {supabase,user}=await currentUser();
 if(!supabase||!user)return {error:"Sign in to save the map. Your places are still here."};
 const listed=await supabase.rpc("list_project_maps",{p_project:project}),maps=listed.data as ProjectMap[]|null;
 if(listed.error||!Array.isArray(maps))return failed;
 if(alreadySaved(maps,title.trim(),document))return {error:null};
 if(maps.length>=40)return {error:"This project already has 40 maps. Delete one or choose another project."};
 const {data,error}=await supabase.rpc("save_project_map",{p_project:project,p_id:null,p_revision:0,p_title:title.trim(),p_doc:document,p_delete:false});
 return error||!data?failed:{error:null};
}
