"use server";
import {revalidatePath} from "next/cache";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { decodePortfolioState,selectedPortfolioIds } from "@/lib/profile-portfolio";
export async function saveProfilePortfolio(form:FormData){
 const {supabase,user}=await currentUser();if(!supabase||!user)redirect("/login?next=/profile/publications");
 const rawRevision=form.get("revision");
 const revision=typeof rawRevision==="string"&&/^\d{1,15}$/.test(rawRevision)?Number(rawRevision):-1,hide=form.get("mode")==="hide";
 const ids=hide?[]:selectedPortfolioIds(form.getAll("works"));
 const showWorks=!hide&&form.has("showWorks");
 // The public counts are chosen in Edit profile and stay as saved. The revision refuses anything newer.
 const read=hide?null:await supabase.rpc("my_profile_portfolio",{p_query:""}),state=read&&!read.error?decodePortfolioState(read.data):null;
 if(!hide&&!state)redirect("/profile/publications?portfolioError=1");
 const showProjects=!!state?.showProjects,showCommentary=!!state?.showCommentary,showArticles=!!state?.showArticles;
 if(!ids||!Number.isSafeInteger(revision)||revision<0||(showWorks&&form.get("consent")!=="yes"))redirect("/profile/publications?portfolioError=1");
 const result=await supabase.rpc("save_my_profile_portfolio",{p_revision:revision,p_selected:ids,p_show_works:showWorks,p_show_project_count:showProjects,p_show_commentary_count:showCommentary,p_show_article_count:showArticles});
 if(!result.error&&result.data===true){revalidatePath("/profile/publications");revalidatePath("/profile");revalidatePath("/people/[handle]","page");}
 redirect("/profile/publications?"+(!result.error&&result.data===true?"portfolioSaved":"portfolioError")+"=1");
}
