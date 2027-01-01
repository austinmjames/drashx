import { pageFrame } from "@/app/components/page-frame";
import { PageHeader } from "@/app/components/page-header";
import { infoPillClass } from "@/app/components/neutral-pill";
import { actionButtonClass } from "@/app/components/action-button";
import type { Metadata } from "next";
import { LockKeyhole, Pencil } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { currentUser } from "@/lib/supabase/server";
import {decodeUsernameStatus} from "@/lib/username-status";
import { emptyDraft, profilePreview, publicProfileHref, type ProfileDraft } from "@/lib/public-profile";
import { decodeBadgeChoices } from "@/lib/profile-badges";
import { ProfileCard } from "../profile-card";
import { Skeleton } from "@/app/components/skeleton";
import { StatusNotice } from "@/app/components/status-notice";
import { loadPublishChoice } from "@/lib/profile-publish-choice-data";
import { PublishChoiceDialog } from "./publish-choice";
import { RedirectSuccessToast } from "@/app/components/action-toast";

export const metadata: Metadata={title:"Profile · DrashX",robots:{index:false,follow:false}};
const fields="public_name,handle,bio,status,religion,show_religion,denomination,show_denomination,interests,primary_language,published,publication_consent_at,author_url,organization_name,organization_url,project_titles,show_projects,image_data,avatar_look";
/** Its own boundary, so the profile never waits for the question. */
async function PublishQuestion(){
  const {supabase,user}=await currentUser();
  const loaded=supabase&&user?await loadPublishChoice(supabase,user.id):null;
  return loaded&&<PublishChoiceDialog key={loaded.choice.token} choice={loaded.choice}/>;
}
async function OwnerProfile({searchParams}:{searchParams:Promise<{saved?:string}>}){
  const {supabase,user}=await currentUser();
  if(!supabase||!user)redirect("/login?next=/profile/view");
  const [result,query,usernameResult,bookstoreResult,badgeResult]=await Promise.all([supabase.from("public_profile_drafts").select(fields).eq("user_id",user.id).maybeSingle().returns<ProfileDraft|null>(),searchParams,supabase.rpc("my_username_status"),supabase.from("public_profile_drafts").select("bookstore_url,show_bookstore_public").eq("user_id",user.id).maybeSingle(),supabase.rpc("my_profile_badges")]);
  const href=result.error?null:publicProfileHref(result.data??emptyDraft);
  if(href)redirect(href+(query.saved==="1"?"?saved=1":""));
  return <main className={pageFrame()}>
    <PageHeader title="Profile" status={<span className={infoPillClass}><LockKeyhole aria-hidden="true" className="size-3.5"/>Private</span>} actions={<Link href="/profile" prefetch={false} aria-label="Edit profile" title="Edit profile" className={actionButtonClass("quiet",true)}><Pencil className="size-5" aria-hidden="true"/></Link>}/>
    {query.saved==="1"&&<RedirectSuccessToast message="Profile saved." parameter="saved"/>}
    {result.error?<StatusNotice tone="warning" retry>Your profile could not be loaded.</StatusNotice>:<>
      <p className="text-sm text-fg-secondary">Only you can see this.</p>
      <ProfileCard badges={(badgeResult.error?null:decodeBadgeChoices(badgeResult.data))?.flatMap(choice=>choice.shown?[choice.badge]:[])} preview={profilePreview({...result.data??emptyDraft,show_photo_public:false,...(!bookstoreResult.error?bookstoreResult.data??{}:{}),handle:decodeUsernameStatus(usernameResult.data)?.handle??result.data?.handle??null})} privateHeading/>
      {query.saved!=="1"&&<Suspense fallback={null}><PublishQuestion/></Suspense>}
    </>}
  </main>;
}
export default function Page(props:Parameters<typeof OwnerProfile>[0]){return <Suspense fallback={<main aria-busy="true" className={pageFrame()}><Skeleton className="h-48 w-full"/></main>}><OwnerProfile {...props}/></Suspense>;}
