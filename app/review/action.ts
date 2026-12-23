"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { nestedRepliesAvailable, reviewFiltersAvailable,replyBranchStatus } from "@/lib/reply-thread-feature";
import { managerContext,managerDiscussionHref } from "@/app/projects/[slug]/articles/manager-data";
import { parseReviewQuery,reviewSource,reviewFilterStatus, reviewHref, reviewTargetHref, validReviewId } from "@/lib/personal-review";

export async function openReviewReply(form:FormData){
 const {supabase,user}=await currentUser();if(!supabase||!user)redirect("/login?next=%2Freview");
 const back=parseReviewQuery(Object.fromEntries(form));const reply=validReviewId(form.get("reply"));
 if(!reply||!back.project)redirect(reviewHref(back));
 const {data:project,error:projectError}=await supabase.from("projects").select("id").eq("slug",back.project).maybeSingle();
 const id=validReviewId(project?.id);
 if(projectError||!id)redirect(reviewHref(back));
 const source=reviewSource(form.get("activitySource"));
 if(form.has("activitySource")){
  const unavailable=()=>{const url=new URL(reviewHref(back),"https://drashx.com");url.searchParams.set("notice","unavailable");redirect(url.pathname+url.search);};
  if(!source||!await nestedRepliesAvailable(supabase))return unavailable();
  const filtered=form.has("reviewFiltered");
  if(filtered&&!await reviewFiltersAvailable(supabase))return unavailable();
  const branchStatus=await replyBranchStatus(supabase),branch=branchStatus==="enabled";
  if(branchStatus==="unavailable"||(branch&&!filtered))return unavailable();
  const {data,error}=filtered?await supabase.rpc(branch?"open_review_branch_reply":"open_review_filtered_reply",{p_kind:source,p_reply:reply,p_project:id,p_mode:back.mode,p_status:reviewFilterStatus(back),p_author:back.user??null}):await supabase.rpc("open_review_activity",{p_kind:source,p_reply:reply,p_project:id});
  const target=Array.isArray(data)?data[0]:null;
  if(error||!target||target.project_slug!==back.project||target.source_kind!==source||validReviewId(target.reply_id)!==reply)return unavailable();
  revalidatePath("/review");
  if(source==="commentary"){
   const href=reviewTargetHref(target,back);if(href)redirect(href);return unavailable();
  }
  const articleId=validReviewId(target.article_id);if(!articleId)return unavailable();
  const ctx=await managerContext(back.project);
  const path=await managerDiscussionHref(ctx,back.project,articleId);if(!path)return unavailable();
  const url=new URL(path,"https://drashx.com");url.searchParams.set("note",String(reply));url.searchParams.set("reviewReturn",reviewHref(back,reply,"article"));url.hash=`article-note-${reply}`;
  redirect(url.pathname+url.search+url.hash);
 }
 const {data,error}=await supabase.rpc("open_project_review_reply",{p_reply:reply,p_project:id});
 const target=Array.isArray(data)?data[0]:null;
 const href=!error&&target&&target.project_slug===back.project?reviewTargetHref(target,back):null;
 if(!href){const url=new URL(reviewHref(back),"https://drashx.com");url.searchParams.set("notice","unavailable");redirect(url.pathname+url.search);}
 redirect(href);
}
