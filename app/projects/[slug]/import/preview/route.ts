import { sameOrigin } from "@/lib/same-origin";
import { currentUser } from "@/lib/supabase/server";
import { loadProjectMembership } from "@/lib/project-membership";
import { loadImportPro } from "@/lib/project-import-pro";
import { authorizeProjectImport } from "@/lib/project-import-preview";
import { buildImportReview,readLimitedCsv } from "@/lib/project-import-review-server";

const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(request:Request,{params}:{params:Promise<{slug:string}>}){
 if(process.env.DRASHX_PROJECT_IMPORT_PREVIEW_ENABLED!=="1")return reply({error:"Import preview is unavailable."},404);
 const url=new URL(request.url);
 if(!sameOrigin(request))return reply({error:"Import preview is unavailable."},403);
 const {slug}=await params;
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))return reply({error:"Project unavailable."},404);
 const {supabase,user}=await currentUser();if(!supabase||!user)return reply({error:"Sign in to preview an import."},401);
 const {data:project,error}=await supabase.from("projects").select("id,title").eq("slug",slug).maybeSingle();
 if(error||!project)return reply({error:"Project unavailable."},404);
 const {membership}=await loadProjectMembership(supabase,project.id,user.id);
 const scope=authorizeProjectImport(url.searchParams.get("kind"),url.searchParams.get("numbering"),membership);
 if(!scope)return reply({error:"You do not have permission for this import or the format is invalid."},403);
 const {data:enabled}=await supabase.rpc("project_import_preview_available",{p_project:project.id});
 if(enabled!==true)return reply({error:"Import preview is unavailable."},404);
 if(await loadImportPro(supabase,project.id)!==true)return reply({error:"Importing needs Pro."},403);
 const bytes=await readLimitedCsv(request);
 if(!bytes)return reply({error:"Choose a nonempty UTF-8 CSV file up to 2 MiB."},400);
 const result=await buildImportReview(supabase,project,user.id,bytes,scope.kind,scope.numbering);
 return "error" in result?reply(result,409):reply({review:result.review});
}
