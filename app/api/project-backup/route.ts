import { currentUser } from "@/lib/supabase/server";
import { decodeBackupPreview, readBackupRequest, validBackupRequestId } from "@/lib/project-backup";
import { slugify } from "@/lib/slug";
import { revalidatePath } from "next/cache";
import {cookies} from "next/headers";
import {projectResumeCookie} from "@/lib/project-resume";
import {workspaceProjectCookieName} from "@/lib/project-passage";

const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
export async function POST(request:Request) {
  if(process.env.DRASHX_PROJECT_BACKUP_ENABLED!=="1")return reply({error:"Backup restoration is unavailable."},404);
  const url=new URL(request.url),origin=request.headers.get("origin"),site=request.headers.get("sec-fetch-site");
  const host=request.headers.get("host")??url.host,protocol=request.headers.get("x-forwarded-proto")==="https"?"https:":url.protocol;
  // The non-simple intent header and JSON type prevent cross-site form submission,
  // including browsers or a test proxy that omit Origin. No CORS response.
  if((origin&&origin!==`${protocol}//${host}`)||(site&&site!=="same-origin"&&site!=="none")||request.headers.get("x-drashx-backup-intent")!=="1")return reply({error:"Backup restoration is unavailable."},403);
  if(request.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json")return reply({error:"Choose a DrashX JSON backup file."},415);
  const mode=url.searchParams.get("mode");
  if(mode!=="preview"&&mode!=="restore")return reply({error:"Choose Preview or Restore."},400);
  const {supabase,user}=await currentUser();
  if(!supabase||!user)return reply({error:"Sign in to restore your backup."},401);
  if((await supabase.rpc("project_backup_available")).data!==true)return reply({error:"Backup restoration is unavailable."},403);
  const file=await readBackupRequest(request);
  if(!file)return reply({error:"Choose a nonempty UTF-8 JSON backup up to 4 MB."},400);
  if(mode==="preview"){
    const {data,error}=await supabase.rpc("preview_project_backup",{p_archive:file});
    const preview=error?null:decodeBackupPreview(data);
    if(!preview)return reply({error:error?.code==="40001"?"The reference catalog has changed since this backup. It needs review before restoration.":"This backup is invalid or was not made for your account on this installation."},409);
    return reply({preview});
  }
  // The title is carried in a request header, not the logged URL; the archive
  // remains raw text (no client parse or numeric rounding).
  const id=request.headers.get("x-drashx-backup-request");
  let title="";
  try{title=decodeURIComponent(request.headers.get("x-drashx-backup-title")??"").trim();}catch{return reply({error:"Enter a valid project title."},400);}
  if(!validBackupRequestId(id)||!title||title.length>200||/[\p{Cc}]/u.test(title))return reply({error:"Enter a valid project title."},400);
  const slug=slugify(title).replace(/-+$/u,"")+"-"+id;
  const {data,error}=await supabase.rpc("restore_project_backup",{p_archive:file,p_title:title,p_slug:slug,p_request:id});
  if(error||typeof data!=="string"||! /^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(data)){
    return reply({error:error?.code==="40001"?"This request or its reference catalog changed. No further project was created.":"The backup could not be restored. Check its preview and your current project permissions. No partial project was created."},409);
  }
  (await cookies()).set(workspaceProjectCookieName(projectResumeCookie(user.id)),data,{path:"/",maxAge:15552000,sameSite:"lax",secure:process.env.NODE_ENV==="production"});
  revalidatePath("/","layout");
  revalidatePath("/projects");
  return reply({slug:data});
}
