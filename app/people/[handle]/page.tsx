import { pageFrame } from "@/app/components/page-frame";
import {PublicPortfolio} from "@/app/components/profile-portfolio";
import {decodePublishedPortfolio} from "@/lib/profile-portfolio";
import type { Metadata } from "next";
import Link from "next/link";
import { MessagesSquare, Pencil } from "lucide-react";
import { actionButtonClass } from "@/app/components/action-button";
import { messageEntryHref } from "@/lib/direct-messages";
import { currentUser } from "@/lib/supabase/server";
import { RedirectSuccessToast } from "@/app/components/action-toast";
import { notFound,redirect } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "@/lib/supabase/env";
import { isPublishedProfile, publishedPreview, publicProfileHref } from "@/lib/public-profile";
import { ProfileCard } from "@/app/profile/profile-card";
import { decodeProfileFollowState } from "@/lib/profile-follow";
import { FollowProfileButton, GuestFollowProfileLink } from "./follow-profile";
import { MoreProfileActions } from "./block-profile";
import { readProfileRecommendations, RecommendationList } from "./profile-recommendations";
import { Skeleton } from "@/app/components/skeleton";

export const metadata: Metadata={title:"Public profile · DrashX",robots:{index:false,follow:true}};

async function OwnerEdit({handle,saved}:{handle:string;saved:boolean}){
  const {supabase,user}=await currentUser();
  if(!supabase||!user)return null;
  // Match the signed-in owner's own consented handle, never a caller-supplied user id.
  const own=await supabase.from("public_profile_drafts").select("handle,published,publication_consent_at").eq("user_id",user.id).maybeSingle();
  if(own.error||!own.data||publicProfileHref(own.data)!==`/people/${encodeURIComponent(handle)}`)return null;
  return <div className="flex justify-end pb-2">{saved&&<RedirectSuccessToast message="Profile saved." parameter="saved"/>}<Link href="/profile" prefetch={false} className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-medium text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><Pencil className="size-4" aria-hidden="true"/>Edit</Link></div>;
}
async function ProfileInteractionActions({handle}:{handle:string}){
  const {supabase,user}=await currentUser();
  if(!supabase||!user)return <div className="flex flex-wrap items-start justify-end gap-2 pb-2"><GuestFollowProfileLink handle={handle}/><MoreProfileActions handle={handle} initial={null}/></div>;
  const [block,follow,own,entry]=await Promise.all([supabase.rpc("profile_block_state",{p_handle:handle}),supabase.rpc("profile_follow_state",{p_handle:handle}),supabase.rpc("my_username_status"),supabase.rpc("message_entry",{p_handle:handle})]);
  if(!own.error&&own.data?.handle===handle)return null;
  const blocked=!block.error&&typeof block.data==="boolean"?block.data:null;
  const messageHref=entry.error?null:messageEntryHref(entry.data,handle);
  const following=follow.error?null:decodeProfileFollowState(follow.data);
  return <div className="flex flex-wrap items-start justify-end gap-2 pb-2">
    {messageHref&&!blocked&&<Link prefetch={false} href={messageHref} className={actionButtonClass("quiet")}><MessagesSquare className="size-4 shrink-0" aria-hidden="true"/>Message</Link>}
    {following&&<FollowProfileButton handle={handle} initial={following}/>}
    <MoreProfileActions handle={handle} initial={blocked}/>
  </div>;
}
async function PublicProfile({params,searchParams}:{params:Promise<{handle:string}>;searchParams:Promise<{saved?:string}>}) {
  const {handle}=await params;
  if(!/^[a-z][a-z0-9-]{2,29}$/.test(handle))notFound();
  await connection();
  const {url,key,configured}=supabaseEnv();
  const db=configured?createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:"no-store"})}}):null;
  if(!db)notFound();
  const [{data,error},portfolioResult,recommendations]=await Promise.all([db.rpc("read_public_profile",{p_handle:handle}),db.rpc("read_public_profile_portfolio",{p_handle:handle}),readProfileRecommendations(handle)]);
  if(error||!isPublishedProfile(data)){
    const alias=await db.rpc("resolve_public_username_alias",{p_handle:handle});
    if(!alias.error&&typeof alias.data==="string"&&alias.data!==handle&&/^[a-z][a-z0-9-]{2,29}$/.test(alias.data))redirect("/people/"+encodeURIComponent(alias.data));
    const {supabase,user}=await currentUser();
    if(supabase&&user){const own=await supabase.rpc("my_username_status");if(!own.error&&own.data?.handle===handle)redirect("/profile/view");}
    notFound();
  }
  const portfolio=portfolioResult.error?null:decodePublishedPortfolio(portfolioResult.data);
  return <main className="mx-auto grid w-full max-w-3xl min-w-0 flex-1 content-start gap-4 px-4 py-4 sm:px-6 sm:py-6 lg:has-[aside]:max-w-6xl lg:has-[aside]:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]"><div className="grid min-w-0 content-start gap-2"><Suspense fallback={null}><OwnerEdit handle={handle} saved={(await searchParams).saved==="1"}/></Suspense><Suspense fallback={null}><ProfileInteractionActions handle={handle}/></Suspense><ProfileCard preview={publishedPreview(data)} publicHeading/>{portfolio&&<PublicPortfolio value={portfolio}/>}</div>{recommendations&&<RecommendationList {...recommendations}/>}</main>;
}

export default function Page(props:Parameters<typeof PublicProfile>[0]){
  return <Suspense fallback={<main aria-busy="true" className={pageFrame()}><Skeleton className="h-48 w-full"/></main>}><PublicProfile {...props}/></Suspense>;
}
