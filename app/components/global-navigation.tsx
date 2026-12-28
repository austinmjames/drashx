import {readMessageSettings} from "@/lib/direct-messages-server";
import {readProjectActivitySummary} from "@/lib/project-announcement-discussion-server";
import { currentProjectInvitationCount } from "@/lib/project-invite-delivery";
import { replyCountMode } from "@/lib/reply-thread-feature";

import { currentReviewSummary } from "@/lib/personal-review-server";
import { headers } from "next/headers";
import { currentUser } from "@/lib/supabase/server";
import { currentReaderProjects } from "@/lib/reader-projects";
import {ownerAvatar} from "@/lib/avatar";
import { publicProfileHref } from "@/lib/public-profile";
import { currentProjectResume, currentWorkspaceProject, projectResumeCookie } from "@/lib/project-resume";
import { ProjectNavigation } from "@/app/projects/[slug]/project-navigation";
import { GlobalNavigationClient } from "./global-navigation-client";

export async function GlobalNavigation() {
  const [{supabase,user},projects,resume,workspace,requestHeaders,review,invitationCount,community,messages]=await Promise.all([currentUser(),currentReaderProjects(),currentProjectResume(),currentWorkspaceProject(),headers(),currentReviewSummary(),currentProjectInvitationCount(),readProjectActivitySummary(),readMessageSettings()]);
  const [own,status]=supabase&&user?await Promise.all([
    supabase.from("public_profile_drafts").select("handle,published,publication_consent_at,avatar_look").eq("user_id",user.id).maybeSingle(),
    supabase.rpc("my_followed_status_unread_count")
  ]):([null,null] as const);
  // Status notifications are global and passive, never part of an individual project's attention count.
  const statusUnread=status&&!status.error&&typeof status.data==="number"&&Number.isSafeInteger(status.data)&&status.data>=0?status.data:0;
  const communityAttention=community?.enabled?community.unread+statusUnread:statusUnread>0?statusUnread:null;
  const ownerPublicHref=own&&!own.error&&own.data?publicProfileHref(own.data):null;
  const mode=supabase&&user?await replyCountMode(supabase):"flat";
  // Once the database counts by thread, only its own count may show: none is better than a different number from the list.
  const exact=projects.every(p=>typeof p.reviewAttention==="number")?projects.reduce((total,p)=>total+(p.reviewAttention??0),0):null;
  const attention=mode==="flat"?review?.attention??null:mode==="unavailable"?null:exact;
  if(user)return <ProjectNavigation invitationCount={invitationCount} projects={projects} activeSlug={workspace?.slug??null} resumeSlug={resume?.project.slug??null} resumeHref={resume?.href??null} storageKey={projectResumeCookie(user.id)+":rail"} ownerPublicHref={ownerPublicHref} ownerAvatar={ownerAvatar(own&&!own.error?own.data:null)} reviewAttention={attention} communityAttention={communityAttention} messageAttention={messages?.unread??null} initialPath={requestHeaders.get("x-drashx-navigation-path") ?? "/"}/>;

  return <GlobalNavigationClient account={{signedIn:Boolean(user),ownerPublicHref}}
    projectSlugs={projects.map(project=>project.slug)} initialPath={requestHeaders.get("x-drashx-navigation-path") ?? "/"}/>;
}
