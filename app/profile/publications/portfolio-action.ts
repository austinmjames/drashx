"use server";
import {revalidatePath} from "next/cache";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { selectedPortfolioIds } from "@/lib/profile-portfolio";
export async function saveProfilePortfolio(form:FormData){
 const {supabase,user}=await currentUser();if(!supabase||!user)redirect("/login?next=/profile/publications");
 const rawRevision=form.get("revision");
 const revision=typeof rawRevision==="string"&&/^\d{1,15}$/.test(rawRevision)?Number(rawRevision):-1,hide=form.get("mode")==="hide";
 const ids=hide?[]:selectedPortfolioIds(form.getAll("works"));
 const showWorks=!hide&&form.has("showWorks"),showProjects=!hide&&form.has("showProjects"),showCommentary=!hide&&form.has("showCommentary"),showArticles=!hide&&form.has("showArticles");
 if(!ids||!Number.isSafeInteger(revision)||revision<0||((showWorks||showProjects||showCommentary||showArticles)&&form.get("consent")!=="yes"))redirect("/profile/publications?portfolioError=1");
 const result=await supabase.rpc("save_my_profile_portfolio",{p_revision:revision,p_selected:ids,p_show_works:showWorks,p_show_project_count:showProjects,p_show_commentary_count:showCommentary,p_show_article_count:showArticles});
 if(!result.error&&result.data===true){revalidatePath("/profile/publications");revalidatePath("/profile");revalidatePath("/people/[handle]","page");}
 redirect("/profile/publications?"+(!result.error&&result.data===true?"portfolioSaved":"portfolioError")+"=1");
}
