import { pageFrame } from "@/app/components/page-frame";
import {PublicPortfolio} from "@/app/components/profile-portfolio";
import {ProfileBadges} from "@/app/components/profile-badges";
import {decodeProfileBadges} from "@/lib/profile-badges";
import {decodePublishedPortfolio} from "@/lib/profile-portfolio";
import type { Metadata } from "next";
import Link from "next/link";
import { MessagesSquare } from "lucide-react";
import { actionButtonClass } from "@/app/components/action-button";
import { messageEntryHref } from "@/lib/direct-messages";
import { currentUser } from "@/lib/supabase/server";
import { RedirectSuccessToast } from "@/app/components/action-toast";
import { notFound,redirect } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "@/lib/supabase/env";
import { isPublishedProfile, publishedPreview } from "@/lib/public-profile";
import { ProfileArt, ProfileDetails, profileFacts } from "@/app/profile/profile-card";
import { PublicEditLink, PublicIdentityHeader } from "@/app/components/public-identity-header";
import { PublicShareButton } from "@/app/components/public-share-button";
import { siteUrl } from "@/lib/site-url";
import { publicProjectDate } from "@/lib/public-project-publication";
import { decodeLikeCount } from "@/lib/work-likes";
import { decodeProfileFollowState } from "@/lib/profile-follow";
import { FollowProfileButton, GuestFollowProfileLink } from "./follow-profile";
import { InviteToProject } from "./invite-to-project";
import { decodeInviteProjects } from "@/lib/project-invitations";
import { MoreProfileActions } from "./block-profile";
import { readProfileRecommendations, RecommendationList } from "@/app/components/public-recommendations";
import { Skeleton } from "@/app/components/skeleton";

import {readPublicProfileShare} from "@/lib/public-identity-share-data";
import {identityShareMetadata} from "@/lib/public-identity-share-metadata";
export async function generateMetadata({params}:{params:Promise<{handle:string}>}):Promise<Metadata>{
  return identityShareMetadata("profile",await readPublicProfileShare((await params).handle));
}

/** Edit for the person themselves; Message, Follow and the rest for everyone else. Share is for all: the page is already public. */
async function ProfileActions({handle,name,saved}:{handle:string;name:string;saved:boolean}){
  const share=<PublicShareButton url={siteUrl()+"/people/"+handle} title={name} label="Share profile"/>;
  const {supabase,user}=await currentUser();
  if(!supabase||!user)return <><GuestFollowProfileLink handle={handle}/>{share}<MoreProfileActions handle={handle} initial={null}/></>;
  const [block,follow,own,entry,invite]=await Promise.all([supabase.rpc("profile_block_state",{p_handle:handle}),supabase.rpc("profile_follow_state",{p_handle:handle}),supabase.rpc("my_username_status"),supabase.rpc("message_entry",{p_handle:handle}),supabase.rpc("profile_invite_projects",{p_handle:handle})]);
  // The signed-in person's own username, never one the caller supplies.
  if(!own.error&&own.data?.handle===handle)return <>{saved&&<RedirectSuccessToast message="Profile saved." parameter="saved"/>}<PublicEditLink href="/profile" label="Edit profile"/>{share}</>;
  const blocked=!block.error&&typeof block.data==="boolean"?block.data:null;
  const messageHref=entry.error?null:messageEntryHref(entry.data,handle);
  const inviteTo=blocked||invite.error?[]:decodeInviteProjects(invite.data);
  const following=follow.error?null:decodeProfileFollowState(follow.data);
  return <>
    {messageHref&&!blocked&&<Link prefetch={false} href={messageHref} className={actionButtonClass("quiet")}><MessagesSquare className="size-4 shrink-0" aria-hidden="true"/>Message</Link>}
    {following&&<FollowProfileButton handle={handle} initial={following}/>}
    {inviteTo.length>0&&<InviteToProject handle={handle} projects={inviteTo}/>}
    {share}
    <MoreProfileActions handle={handle} initial={blocked}/>
  </>;
}
async function PublicProfile({params,searchParams}:{params:Promise<{handle:string}>;searchParams:Promise<{saved?:string}>}) {
  const {handle}=await params;
  if(!/^[a-z][a-z0-9-]{2,29}$/.test(handle))notFound();
  await connection();
  const {url,key,configured}=supabaseEnv();
  const db=configured?createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:"no-store"})}}):null;
  if(!db)notFound();
  const [{data,error},joinedResult,portfolioResult,recommendations,badgeResult,likesResult]=await Promise.all([db.rpc("read_public_profile",{p_handle:handle}),db.rpc("public_profile_joined",{p_handle:handle}),db.rpc("read_public_profile_portfolio",{p_handle:handle}),readProfileRecommendations(handle),db.rpc("read_profile_badges",{p_handle:handle}),db.rpc("profile_like_total",{p_handle:handle})]);
  if(error||!isPublishedProfile(data)){
    const alias=await db.rpc("resolve_public_username_alias",{p_handle:handle});
    if(!alias.error&&typeof alias.data==="string"&&alias.data!==handle&&/^[a-z][a-z0-9-]{2,29}$/.test(alias.data))redirect("/people/"+encodeURIComponent(alias.data));
    const {supabase,user}=await currentUser();
    if(supabase&&user){const own=await supabase.rpc("my_username_status");if(!own.error&&own.data?.handle===handle)redirect("/profile/view");}
    notFound();
  }
  const portfolio=portfolioResult.error?null:decodePublishedPortfolio(portfolioResult.data);
  const likes=likesResult.error?null:decodeLikeCount(likesResult.data);
  const preview=publishedPreview(data),joined=!joinedResult.error&&typeof joinedResult.data==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(joinedResult.data)?joinedResult.data:null;
  return <main className="mx-auto grid w-full max-w-3xl min-w-0 flex-1 content-start gap-4 px-4 py-4 sm:px-6 sm:py-6 lg:has-[aside]:max-w-6xl lg:has-[aside]:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]"><div className="grid min-w-0 content-start gap-4">
    <article aria-label="Public profile" className="grid min-w-0 gap-4 wrap-anywhere">
      <PublicIdentityHeader label="Public profile header" art={<ProfileArt preview={preview} large/>} title={preview.name||"Name"} username={preview.handle} badges={<ProfileBadges badges={badgeResult.error?[]:decodeProfileBadges(badgeResult.data)}/>} summary={preview.status}
        facts={[...joined?[["Joined",<time key="joined" dateTime={joined}>{publicProjectDate(joined)}</time>] as const]:[],...profileFacts(preview),...likes===null?[]:[[likes===1?"Like":"Likes",likes.toLocaleString("en-US")] as const]]}
        actions={<Suspense fallback={<Skeleton className="h-11 w-28 rounded-full"/>}><ProfileActions handle={handle} name={preview.name||"@"+handle} saved={(await searchParams).saved==="1"}/></Suspense>}/>
      <ProfileDetails preview={preview} heading="h2" headed/>
    </article>
    {portfolio&&<PublicPortfolio value={portfolio}/>}</div>{recommendations&&<RecommendationList {...recommendations}/>}</main>;
}

export default function Page(props:Parameters<typeof PublicProfile>[0]){
  return <Suspense fallback={<main aria-busy="true" className={pageFrame()}><Skeleton className="h-48 w-full"/></main>}><PublicProfile {...props}/></Suspense>;
}
