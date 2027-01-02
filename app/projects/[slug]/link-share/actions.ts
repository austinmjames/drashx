"use server";
import {redirect} from "next/navigation";
import {publicationContext} from "../publication/context";
import {isPublicWorkId,isWorkKind} from "@/lib/public-work-publication";
import {canWithdrawLinkShare,decodeLinkShareState,linkShareReviewPath} from "@/lib/link-share";
export async function changeLinkShare(slug:string,kind:string,id:number,form:FormData){
 const {supabase,project}=await publicationContext(slug);
 if(!isWorkKind(kind)||!Number.isSafeInteger(id)||id<1)redirect("/projects/"+encodeURIComponent(slug));
 const path=linkShareReviewPath(slug,kind,id),rev=Number(form.get("revision")),mode=form.get("mode");
 const result=await supabase.rpc("my_link_share",{p_project:project.id,p_kind:kind,p_source:id});
 const state=result.error?null:decodeLinkShareState(result.data);
 if(!state||!Number.isSafeInteger(rev)||rev<0||state.revision!==rev)redirect(path+"?error=1");
 let ok=false;
 if(mode==="submit"&&state.canAuthor&&form.get("consent")==="yes"){
 const hash=form.get("hash"),byline=form.get("byline"),projectTag=form.get("projectTag"),religionTag=form.get("religionTag");
 if(hash===state.sourceHash&&typeof byline==="string"&&[...byline].length<=80&&typeof projectTag==="string"&&[...projectTag].length<=40&&typeof religionTag==="string"&&[...religionTag].length<=40){
 const copy={p_project:project.id,p_kind:kind,p_source:id,p_revision:rev,p_source_hash:hash,p_byline:byline,p_project_tag:projectTag,p_religion_tag:religionTag,p_consent:true};
 // A cached older form cannot confer consent to wording it never displayed.
 const namesProject=form.get("projectNameConsent")==="link-project-v1";
 let r=await supabase.rpc(namesProject?"submit_link_share_with_project":"submit_link_share",copy).retry(false);
 // A database without the newer function shares the same copy and leaves the project unnamed.
 if(namesProject&&r.error?.code==="PGRST202")r=await supabase.rpc("submit_link_share",copy).retry(false);
 ok=!r.error&&isPublicWorkId(r.data);}
 }else if(mode==="approve"&&state.canOwner&&state.id&&state.state==="pending"&&state.enabled&&!state.sourceChanged&&form.get("consent")==="yes"){
 const namesProject=form.get("projectNameConsent")==="link-project-v1",copy={p_id:state.id,p_revision:rev,p_consent:true};
 let r=await supabase.rpc(namesProject?"approve_link_share_with_project":"approve_link_share",copy).retry(false);
 if(namesProject&&r.error?.code==="PGRST202")r=await supabase.rpc("approve_link_share",copy).retry(false);
 ok=!r.error&&r.data===true;
 }else if(mode==="withdraw"&&canWithdrawLinkShare(state)&&state.id){
 const r=await supabase.rpc("withdraw_link_share",{p_id:state.id,p_revision:rev});ok=!r.error&&r.data===true;
 }
 redirect(path+(ok?"?saved=1":"?error=1"));
}
