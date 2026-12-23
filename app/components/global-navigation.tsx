import {readProjectActivitySummary} from "@/lib/project-announcement-discussion-server";
import { currentProjectInvitationCount } from "@/lib/project-invite-delivery";
import { nestedRepliesAvailable,replyBranchStatus } from "@/lib/reply-thread-feature";

import { currentReviewSummary } from "@/lib/personal-review-server";
import { headers } from "next/headers";
import { currentUser } from "@/lib/supabase/server";
import { currentReaderProjects } from "@/lib/reader-projects";
import {parseAvatarSelection} from "@/lib/avatar-selection";
import {defaultAvatar} from "@/lib/avatar-options";
import { publicProfileHref } from "@/lib/public-profile";
import { currentProjectResume, projectResumeCookie } from "@/lib/project-resume";
import { ProjectNavigation } from "@/app/projects/[slug]/project-navigation";
import { GlobalNavigationClient } from "./global-navigation-client";

export async function GlobalNavigation() {
  const [{supabase,user},projects,resume,requestHeaders,review,invitationCount,community]=await Promise.all([currentUser(),currentReaderProjects(),currentProjectResume(),headers(),currentReviewSummary(),currentProjectInvitationCount(),readProjectActivitySummary()]);
  const own= supabase&&user ? await supabase.from("public_profile_drafts").select("handle,published,publication_consent_at,avatar_style,show_avatar_public,show_avatar_project").eq("user_id",user.id).maybeSingle():null;
  const ownerPublicHref=own&&!own.error&&own.data?publicProfileHref(own.data):null;
  const branch=supabase&&user?await replyBranchStatus(supabase):"disabled";
  const exactCounts=supabase&&await nestedRepliesAvailable(supabase)&&projects.length&&projects.every(p=>typeof p.reviewAttention==="number");
  const attention=exactCounts?projects.reduce((total,p)=>total+(p.reviewAttention??0),0):branch!=="disabled"?null:review?.attention??null;
  if(user)return <ProjectNavigation invitationCount={invitationCount} projects={projects} resumeSlug={resume?.project.slug??null} resumeHref={resume?.href??null} storageKey={projectResumeCookie(user.id)+":rail"} ownerPublicHref={ownerPublicHref} ownerAvatar={own&&!own.error&&own.data?.show_avatar_public===true&&own.data?.show_avatar_project===true?parseAvatarSelection(own.data?.avatar_style)??defaultAvatar:defaultAvatar} reviewAttention={attention} communityAttention={community?.enabled?community.unread:null} initialPath={requestHeaders.get("x-drashx-navigation-path") ?? "/"}/>;

  return <GlobalNavigationClient account={{signedIn:Boolean(user),ownerPublicHref}}
    projectSlugs={projects.map(project=>project.slug)} initialPath={requestHeaders.get("x-drashx-navigation-path") ?? "/"}/>;
}
