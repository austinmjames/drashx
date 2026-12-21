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
  const counts=supabase&&user?await supabase.rpc("personal_review_project_counts"):null;
  const reviewCounts=Object.fromEntries((Array.isArray(counts?.data)?counts.data:[]).flatMap((row:{project_slug?:unknown;attention?:unknown})=>typeof row.project_slug==="string"&&typeof row.attention==="number"?[[row.project_slug,row.attention]]:[]));
  if(user)return <ProjectNavigation projects={projects} resumeSlug={resume?.project.slug??null} resumeHref={resume?.href??null} storageKey={projectResumeCookie(user.id)+":rail"} ownerPublicHref={ownerPublicHref} reviewAttention={review?.attention??null} reviewCounts={reviewCounts} initialPath={requestHeaders.get("x-drashx-navigation-path") ?? "/"}/>;
  return <GlobalNavigationClient account={{signedIn:Boolean(user),ownerPublicHref}}
    projectSlugs={projects.map(project=>project.slug)} initialPath={requestHeaders.get("x-drashx-navigation-path") ?? "/"}/>;
}
