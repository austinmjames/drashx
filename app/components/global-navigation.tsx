import { nestedRepliesAvailable } from "@/lib/reply-thread-feature";
import { currentReviewSummary } from "@/lib/personal-review-server";
import { headers } from "next/headers";
import { currentUser } from "@/lib/supabase/server";
import { currentReaderProjects } from "@/lib/reader-projects";
import { publicProfileHref } from "@/lib/public-profile";
import { currentProjectResume, projectResumeCookie } from "@/lib/project-resume";
import { ProjectNavigation } from "@/app/projects/[slug]/project-navigation";
import { GlobalNavigationClient } from "./global-navigation-client";

export async function GlobalNavigation() {
  const [{supabase,user},projects,resume,requestHeaders,review]=await Promise.all([currentUser(),currentReaderProjects(),currentProjectResume(),headers(),currentReviewSummary()]);
  const own= supabase&&user ? await supabase.from("public_profile_drafts").select("handle,published,publication_consent_at").eq("user_id",user.id).maybeSingle():null;
  const ownerPublicHref=own&&!own.error&&own.data?publicProfileHref(own.data):null;
  const attention=supabase&&await nestedRepliesAvailable(supabase)&&projects.length&&projects.every(p=>typeof p.reviewAttention==="number")?projects.reduce((total,p)=>total+(p.reviewAttention??0),0):review?.attention??null;
  if(user)return <ProjectNavigation projects={projects} resumeSlug={resume?.project.slug??null} resumeHref={resume?.href??null} storageKey={projectResumeCookie(user.id)+":rail"} ownerPublicHref={ownerPublicHref} reviewAttention={attention} initialPath={requestHeaders.get("x-drashx-navigation-path") ?? "/"}/>;
  return <GlobalNavigationClient account={{signedIn:Boolean(user),ownerPublicHref}}
    projectSlugs={projects.map(project=>project.slug)} initialPath={requestHeaders.get("x-drashx-navigation-path") ?? "/"}/>;
}
