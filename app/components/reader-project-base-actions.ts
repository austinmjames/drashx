"use server";
import {revalidatePath} from "next/cache";
import {currentUser} from "@/lib/supabase/server";
import {DXT_PROJECT_TRANSLATION_BASE,PROJECT_TRANSLATION_BASES,parseProjectTranslationBase,projectDxtBaseAvailable,readProjectTranslationSettings,type ProjectTranslationBase} from "@/lib/project-translation-base";

export type ReaderProjectBase = {edition:ProjectTranslationBase;options:{value:ProjectTranslationBase;label:string}[]};
async function ownerProject(slug:string){
  if(typeof slug!=="string"||!slug.length||slug.length>150)return null;
  const {supabase,user}=await currentUser();
  if(!supabase||!user)return null;
  const {data,error}=await supabase.from("projects").select("id,owner_id").eq("slug",slug).maybeSingle();
  return !error&&data&&data.owner_id===user.id?{db:supabase,id:data.id}:null;
}
/** Called only when a project Reader options actually opens. No selector is
 * shown to a viewer or after the first saved edit. */
export async function getReaderProjectBase(slug:string):Promise<ReaderProjectBase|null>{
  const project=await ownerProject(slug);
  if(!project)return null;
  const settings=await readProjectTranslationSettings(project.db,project.id);
  if(!settings||settings.locked)return null;
  const dxt=await projectDxtBaseAvailable(project.db,project.id);
  const editions=dxt||settings.edition==="dxt-2026"?[...PROJECT_TRANSLATION_BASES,DXT_PROJECT_TRANSLATION_BASE]:PROJECT_TRANSLATION_BASES;
  return {edition:settings.edition,options:editions.map(e=>({value:e.key,label:e.label}))};
}
export async function chooseReaderProjectBase(slug:string,raw:unknown):Promise<"saved"|"locked"|"error">{
  const edition=parseProjectTranslationBase(raw);
  const project=await ownerProject(slug);
  if(!edition||!project)return "error";
  const settings=await readProjectTranslationSettings(project.db,project.id);
  if(!settings)return "error";
  if(settings.locked)return "locked";
  const {data,error}=await project.db.rpc("choose_project_translation",{p_project:project.id,p_edition:edition});
  if(error)return "error";
  if(data!==true)return "locked";
  revalidatePath(`/projects/${encodeURIComponent(slug)}`);
  revalidatePath("/projects/[slug]/commentary/[book]/[chapter]","page");
  return "saved";
}
