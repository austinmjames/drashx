"use server";
import {currentUser} from "@/lib/supabase/server";
import {canonicalLanguageTag} from "@/lib/language-availability";
import {decodeSectionTranslation} from "@/lib/project-section-translation";
export async function saveSectionTranslation(project:string,section:number,language:string,body:string,revision:number){
 const tag=canonicalLanguageTag(language);
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(project)||!Number.isSafeInteger(section)||section<1||!tag||typeof body!=="string"||!body.trim()||Array.from(body).length>20000||!Number.isSafeInteger(revision)||revision<0)return {ok:false as const,conflict:false};
 const {user,supabase}=await currentUser();if(!user||!supabase)return {ok:false as const,conflict:false};
 const scope=await supabase.from("projects").select("id").eq("slug",project).maybeSingle();
 if(scope.error||!scope.data)return {ok:false as const,conflict:false};
 const saved=await supabase.rpc("save_project_section_translation",{p_project:scope.data.id,p_section:section,p_language:tag.toLowerCase(),p_body:body,p_revision:revision});
 const state=decodeSectionTranslation(saved.data);
 return !saved.error&&state?{ok:true as const,state}:{ok:false as const,conflict:!saved.error&&saved.data?.conflict===true};
}
