import {currentUser} from "@/lib/supabase/server";
import {OUTBOX_MAX_OPERATIONS,OUTBOX_MAX_OPERATION_BYTES,validOfflineTarget} from "@/lib/offline-edit-outbox";
import {readOfflineChapter,readOfflinePlaces,readOfflineSnapshot} from "@/lib/offline-edit-server";
import {offlineEditsEnabled} from "@/lib/offline-edits-feature";
import {isJsonRequest,readSmallJson,RequestBodyTooLarge} from "@/lib/request-json";

const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
const ARGS=["p_project","p_operation","p_kind","p_verse","p_entry","p_edition","p_draft","p_base","p_payload"];
/** Every answer names who is really signed in and which project this is, so a device never sends one person's
 * edits as another. The database checks membership, permission, Pro and terms again for each edit. */
export async function POST(request:Request,{params}:{params:Promise<{slug:string}>}){
 const origin=request.headers.get("origin"),{slug}=await params;
 if(!offlineEditsEnabled()||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))return reply({},404);
 if(origin&&origin!==new URL(request.url).origin)return reply({},403);
 const {supabase,user}=await currentUser();if(!supabase||!user)return reply({accountId:null,projectId:null});
 if(!isJsonRequest(request))return reply({},415);
 let raw:unknown;try{raw=await readSmallJson(request,OUTBOX_MAX_OPERATION_BYTES*2+4_000);}catch(error){return reply({},error instanceof RequestBodyTooLarge?413:400);}
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return reply({},400);
 const body=raw as Record<string,unknown>;
 const {data:project,error}=await supabase.from("projects").select("id").eq("slug",slug).maybeSingle();if(error)return reply({},503);
 const scope={accountId:user.id,projectId:project?.id as number},who={accountId:user.id,projectId:project?.id??null};
 if(!project||body.accountId!==user.id||body.projectId!==project.id)return reply(who);
 if(body.action==="check"){
  const ids=Array.isArray(body.verses)?body.verses.filter((id):id is number=>Number.isSafeInteger(id)&&(id as number)>0).slice(0,OUTBOX_MAX_OPERATIONS):[];
  return reply({...who,places:await readOfflinePlaces(supabase,ids)});
 }
 if(body.action==="chapter"){
  if(typeof body.book!=="string"||!Number.isSafeInteger(body.chapter))return reply({},400);
  const chapter=await readOfflineChapter(supabase,scope,body.book,body.chapter as number);
  return chapter===null?reply({},503):reply(chapter==="denied"?{...who,denied:true}:{...who,chapter});
 }
 if(body.action==="snapshot"){
  if(!validOfflineTarget(body.target))return reply({},400);
  const found=await readOfflineSnapshot(supabase,scope,body.target);
  return "failed" in found?reply({},503):reply({...who,...found});
 }
 const args=body.args as Record<string,unknown>|undefined;
 if(body.action!=="apply"||!args||typeof args!=="object"||Object.keys(args).length!==ARGS.length||!ARGS.every(key=>Object.hasOwn(args,key))||args.p_project!==project.id)return reply({},400);
 const {data,error:refused}=await supabase.rpc("apply_offline_edit",args).retry(false);
 return reply(refused?{...who,code:refused.code}:{...who,receipt:data});
}
