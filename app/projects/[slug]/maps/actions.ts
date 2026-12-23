"use server";
import {currentUser} from "@/lib/supabase/server";
import type {MapDocument,ProjectMap} from "@/lib/project-maps";
export async function saveMap(project:number,id:string|null,revision:number,title:string,document:MapDocument,remove=false):Promise<{map:ProjectMap|null;error:string|null}>{
 if(process.env.DRASHX_PROJECT_MAPS_ENABLED!=="1"||!Number.isSafeInteger(project)||project<1||!Number.isSafeInteger(revision)||revision<0||typeof title!=="string"||typeof remove!=="boolean"||id!==null&&(typeof id!=="string"||!/^[a-f0-9-]{36}$/.test(id)))return {map:null,error:"Map unavailable."};
 const {supabase,user}=await currentUser();
 if(!supabase||!user)return {map:null,error:"Sign in to continue."};
 const {data,error}=await supabase.rpc("save_project_map",{p_project:project,p_id:id,p_revision:revision,p_title:title,p_doc:document,p_delete:remove});
 if(error||!data)return {map:null,error:error?.code==="40001"?"This map changed. Your draft is still here; copy your changes before reloading.":"Could not save the map. Check fields, permissions, and limits, then try again."};
 return {map:data as ProjectMap,error:null};
}
