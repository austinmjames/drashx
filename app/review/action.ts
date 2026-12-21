"use server";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { parseReviewQuery, reviewHref, reviewTargetHref, validReviewId } from "@/lib/personal-review";

export async function openReviewReply(form:FormData){
 const {supabase,user}=await currentUser();if(!supabase||!user)redirect("/login?next=%2Freview");
 const back=parseReviewQuery(Object.fromEntries(form));const reply=validReviewId(form.get("reply"));
 if(!reply)redirect(reviewHref(back));
 const {data,error}=await supabase.rpc("open_personal_review_reply",{p_reply:reply});
 const target=Array.isArray(data)?data[0]:null;
 const href=!error&&target?reviewTargetHref(target,back):null;
 if(!href){const url=new URL(reviewHref(back),"https://drashx.com");url.searchParams.set("notice","unavailable");redirect(url.pathname+url.search);}
 redirect(href);
}
