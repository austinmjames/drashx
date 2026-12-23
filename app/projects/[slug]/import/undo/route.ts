import { currentUser } from "@/lib/supabase/server";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(request:Request,{params}:{params:Promise<{slug:string}>}){
 if(process.env.DRASHX_PROJECT_IMPORT_COMMIT_ENABLED!=="1")return reply({error:"Undo unavailable."},404);
 const origin=request.headers.get("origin");if(origin&&origin!==new URL(request.url).origin)return reply({error:"Undo unavailable."},403);
 const {slug}=await params,batch=request.headers.get("x-import-batch");
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||!batch||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(batch))return reply({error:"Undo unavailable."},400);
 const {supabase,user}=await currentUser();if(!supabase||!user)return reply({error:"Sign in to undo."},401);
 const {data:project}=await supabase.from("projects").select("id").eq("slug",slug).maybeSingle();if(!project)return reply({error:"Project unavailable."},404);
 const result=await supabase.rpc("project_import_undo",{p_project:project.id,p_batch:batch});
 return result.error||!result.data?reply({error:result.error?.code==="40001"?"The imported writing has changed or has replies or footnotes. No writing was removed.":"Undo not confirmed. Review the current writing or retry the same Undo."},409):reply({receipt:result.data});
}
