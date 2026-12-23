import 'server-only';
import {cache} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import {decodeTranslationFamilies,type TranslationFamilyState} from './project-translation-families';
export const readProjectTranslationFamilies=cache(async(db:SupabaseClient,projectId:number):Promise<TranslationFamilyState>=>{
 if(process.env.DRASHX_TRANSLATION_FAMILIES_ENABLED!=='1')return {state:'off'};
 const capability=await db.rpc('project_translation_families_available');if(capability.error)return {state:capability.error.code==='PGRST202'||capability.error.code==='42883'?'off':'unavailable'};if(capability.data!==true)return {state:'off'};
 const result=await db.rpc('my_project_translation_families',{p_project:projectId});return result.error?{state:'unavailable'}:decodeTranslationFamilies(result.data);
});
