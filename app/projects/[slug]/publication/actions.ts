"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { publicationContext } from "./context";
import { MAX_PREVIEWS,isWorkKind,isPublicWorkId,workReviewPath,decodeWorkState,commentaryPublicationMenuLabel,type PublicationMenuResult } from "@/lib/public-work-publication";
/** Resolve only the menu label on demand; never return the private manuscript
 * snapshot or run this RPC once per commentary at chapter load. */
export async function readCommentaryPublicationMenu(slug:string,sourceId:number):Promise<PublicationMenuResult>{
 if(typeof slug!=="string"||slug.length>150||!Number.isSafeInteger(sourceId)||sourceId<1)return {ok:true,label:null};
 try{
  const {supabase,project}=await publicationContext(slug);
  const result=await supabase.rpc("my_work_publication",{p_project:project.id,p_kind:"commentary",p_id:sourceId});
  if(result.error)return {ok:false};
  if(result.data===null)return {ok:true,label:null};
  const state=decodeWorkState(result.data);
  return state?{ok:true,label:commentaryPublicationMenuLabel(state)}:{ok:false};
 }catch{return {ok:false};}
}
export async function changeWorkPublication(slug:string,kind:string,sourceId:number,form:FormData){
 const {supabase,project}=await publicationContext(slug);
 if(!isWorkKind(kind)||!Number.isSafeInteger(sourceId)||sourceId<1)redirect("/projects/"+encodeURIComponent(slug)+"/publication");
 const path=workReviewPath(slug,kind,sourceId);
 const rev=Number(form.get("revision")),mode=form.get("mode");
 const stateResult=await supabase.rpc("my_work_publication",{p_project:project.id,p_kind:kind,p_id:sourceId});
 const state=stateResult.error?null:decodeWorkState(stateResult.data);
 if(!state||!Number.isSafeInteger(rev)||rev<0||state.revision!==rev)redirect(path+"?error=1");
 let ok=false;
 if(mode==="submit"&&state.canAuthor&&form.get("consent")==="yes"){
  const hash=form.get("hash"),byline=form.get("byline");
  if(typeof hash==="string"&&hash===state.sourceHash&&typeof byline==="string"&&[...byline].length<=80){
   const result=await supabase.rpc("submit_work_publication",{p_project:project.id,p_kind:kind,p_id:sourceId,p_revision:rev,p_source_hash:hash,p_byline:byline});ok=!result.error&&isPublicWorkId(result.data);
  }
 }else if(mode==="approve"&&state.canOwner&&state.id&&form.get("consent")==="yes"){
  const result=await supabase.rpc("approve_work_publication",{p_public_id:state.id,p_revision:rev});ok=!result.error&&result.data===true;
 }else if(mode==="withdraw"&&state.id){
  const result=await supabase.rpc("withdraw_work_publication",{p_public_id:state.id,p_revision:rev});ok=!result.error&&result.data===true;
 }
 redirect(path+(ok?"?saved=1":"?error=1"));
}
export async function withdrawProjectWork(slug:string,form:FormData){
 const {supabase,project}=await publicationContext(slug);
 const path="/projects/"+encodeURIComponent(project.slug)+"/publication",id=form.get("id"),rev=Number(form.get("revision"));
 if(!isPublicWorkId(id)||!Number.isSafeInteger(rev)||rev<1)redirect(path+"?error=1");
 const result=await supabase.rpc("project_work_publications",{p_project:project.id});
 const {decodeManagedWorks}=await import("@/lib/public-work-publication");
 if(result.error||!decodeManagedWorks(result.data).some(work=>work.id===id&&work.revision===rev&&work.state!=="withdrawn"))redirect(path+"?error=1");
 const changed=await supabase.rpc("withdraw_work_publication",{p_public_id:id,p_revision:rev});
 redirect(path+(!changed.error&&changed.data===true?"?saved=1":"?error=1"));
}
export async function savePreviews(slug:string,revision:number,ids:string[]):Promise<{ok:true}|{ok:false;error:string}>{
 const {supabase,project}=await publicationContext(slug);
 if(!Number.isSafeInteger(revision)||revision<0||!Array.isArray(ids)||ids.length>MAX_PREVIEWS||!ids.every(isPublicWorkId))return {ok:false,error:"Previews were not saved. Reload and try again."};
 const {error}=await supabase.rpc("save_project_previews",{p_project:project.id,p_revision:revision,p_ids:ids});
 if(error)return {ok:false,error:error.code==="40001"||error.code==="22023"?"Your published pieces changed. Reload and choose again.":"Previews were not saved. Try again."};
 revalidatePath("/projects/"+encodeURIComponent(project.slug)+"/publication");
 return {ok:true};
}
