import "server-only";
import {cache} from "react";
import type {SupabaseClient} from "@supabase/supabase-js";
import {decodeNamedTranslations,type NamedTranslationState} from "./named-project-translations";

export const readNamedProjectTranslations=cache(async(db:SupabaseClient,projectId:number,workId:number|null=null):Promise<NamedTranslationState>=>{
  if(process.env.DRASHX_NAMED_TRANSLATIONS_ENABLED!=="1")return {state:"off"};
  const capability=await db.rpc("named_project_translations_available");
  if(capability.error)return {state:capability.error.code==="PGRST202"||capability.error.code==="42883"?"off":"unavailable"};
  if(capability.data!==true)return {state:"off"};
  const result=await db.rpc("my_project_named_translations",{p_project:projectId,p_work:workId});
  if(result.error||result.data==null)return {state:"unavailable"};
  const state=decodeNamedTranslations(result.data);
  if(state.state!=="ready"||(workId!==null&&(state.items.length!==1||state.items[0].workId!==workId)))return {state:"unavailable"};
  return state;
});
