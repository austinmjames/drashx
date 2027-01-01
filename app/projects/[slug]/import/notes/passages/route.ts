import {currentUser} from "@/lib/supabase/server";
import {photoNotesEnabled} from "@/lib/photo-notes-feature";
import {readNotePassages,NOTE_PLACES} from "@/lib/photo-note-passages";
import {isJsonRequest,readSmallJson,RequestBodyTooLarge} from "@/lib/request-json";
import {loadImportPro} from "@/lib/project-import-pro";

const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
/** The verses that references point at. Only the references are sent here, never the notes. */
export async function POST(request:Request,{params}:{params:Promise<{slug:string}>}){
 const origin=request.headers.get("origin"),{slug}=await params;
 if(!photoNotesEnabled()||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))return reply({},404);
 if(origin&&origin!==new URL(request.url).origin)return reply({},403);
 const {supabase,user}=await currentUser();if(!supabase||!user)return reply({},401);
 if(!isJsonRequest(request))return reply({},415);
 let places:unknown;try{places=await readSmallJson(request,NOTE_PLACES*60);}catch(error){return reply({},error instanceof RequestBodyTooLarge?413:400);}
 const {data:project}=await supabase.from("projects").select("id").eq("slug",slug).maybeSingle();if(!project)return reply({},404);
 const [pro,open]=await Promise.all([loadImportPro(supabase,project.id),supabase.rpc("project_import_commit_available",{p_project:project.id,p_kind:"commentary"})]);
 if(pro!==true||open.error||open.data!==true)return reply({},403);
 const verses=await readNotePassages(supabase,project.id,places);
 return verses?reply({verses}):reply({},400);
}
