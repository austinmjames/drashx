import { currentUser } from "@/lib/supabase/server";
import { PROJECT_BACKUP_MAX_BYTES } from "@/lib/project-backup";

const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
const reply=(error:string,status:number)=>Response.json({error},{status,headers});
export async function GET(_request:Request,{params}:{params:Promise<{slug:string}>}){
  if(process.env.DRASHX_PROJECT_BACKUP_ENABLED!=="1")return reply("Backup is unavailable.",404);
  const {slug}=await params;
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(slug))return reply("Project unavailable.",404);
  const {supabase,user}=await currentUser();
  if(!supabase||!user)return reply("Sign in to download a backup.",401);
  const {data:project}=await supabase.from("projects").select("id,owner_id").eq("slug",slug).maybeSingle();
  if(!project||project.owner_id!==user.id)return reply("Project unavailable.",404);
  const {data,error}=await supabase.rpc("download_project_backup",{p_project:project.id});
  if(error||typeof data!=="string")return reply(error?.code==="54000"?"This project exceeds the current backup size limit. Nothing was downloaded.":"The backup is unavailable.",error?.code==="54000"?413:403);
  if(new TextEncoder().encode(data).byteLength>PROJECT_BACKUP_MAX_BYTES)return reply("This project exceeds the current backup size limit. Nothing was downloaded.",413);
  return new Response(data,{headers:{...headers,"Content-Type":"application/json; charset=utf-8","Content-Disposition":`attachment; filename="${slug}-drashx-backup-v1.json"`}});
}
