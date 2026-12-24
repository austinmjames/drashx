import { PageHeader } from "@/app/components/page-header";
import { infoPillClass } from "@/app/components/neutral-pill";
import { actionButtonClass } from "@/app/components/action-button";
import type { Metadata } from "next";
import {defaultAvatar} from "@/lib/avatar-options";
import { LockKeyhole, Pencil } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { currentUser } from "@/lib/supabase/server";
import {decodeUsernameStatus} from "@/lib/username-status";
import { emptyDraft, profilePreview, publicProfileHref, type ProfileDraft } from "@/lib/public-profile";
import { ProfileCard } from "../profile-card";
import { Skeleton } from "@/app/components/skeleton";
import { StatusNotice } from "@/app/components/status-notice";
import { RedirectSuccessToast } from "@/app/components/action-toast";

export const metadata: Metadata={title:"Profile · DrashX",robots:{index:false,follow:false}};
const fields="public_name,handle,bio,status,religion,show_religion,denomination,show_denomination,interests,primary_language,published,publication_consent_at,author_url,organization_name,organization_url,project_titles,show_projects,image_data,avatar_style,show_avatar_public,show_avatar_project";
async function OwnerProfile({searchParams}:{searchParams:Promise<{saved?:string;unpublished?:string}>}){
  const {supabase,user}=await currentUser();
  if(!supabase||!user)redirect("/login?next=/profile/view");
  const [result,query,usernameResult,bookstoreResult]=await Promise.all([supabase.from("public_profile_drafts").select(fields).eq("user_id",user.id).maybeSingle().returns<ProfileDraft|null>(),searchParams,supabase.rpc("my_username_status"),supabase.from("public_profile_drafts").select("bookstore_url,show_bookstore_public").eq("user_id",user.id).maybeSingle()]);
  const href=result.error?null:publicProfileHref(result.data??emptyDraft);
  if(href)redirect(href+(query.saved==="1"?"?saved=1":""));
  return <main className="mx-auto grid w-full max-w-3xl min-w-0 flex-1 content-start gap-3 px-4 py-6 sm:px-6">
    <PageHeader title="Profile" status={<span className={infoPillClass}><LockKeyhole aria-hidden="true" className="size-3.5"/>Private</span>} actions={<Link href="/profile" prefetch={false} aria-label="Edit profile" title="Edit profile" className={actionButtonClass("quiet",true)}><Pencil className="size-5" aria-hidden="true"/></Link>}/>
    {query.saved==="1"&&<RedirectSuccessToast message="Profile saved." parameter="saved"/>}
    {query.unpublished==="1"&&<RedirectSuccessToast message="Profile unpublished." parameter="unpublished"/>}
    {result.error?<StatusNotice tone="warning">Your profile could not be loaded. Try again.</StatusNotice>:<>
      <p className="text-sm text-fg-secondary">Private preview. Only you can see this until you publish it.</p>
      <ProfileCard preview={profilePreview({...result.data??emptyDraft,avatar_style:result.data?.show_avatar_public&&result.data?.show_avatar_project?result.data.avatar_style??defaultAvatar:defaultAvatar,show_avatar_public:true,show_photo_public:false,...(!bookstoreResult.error?bookstoreResult.data??{}:{}),handle:decodeUsernameStatus(usernameResult.data)?.handle??result.data?.handle??null})} privateHeading/>
    </>}
  </main>;
}
export default function Page(props:Parameters<typeof OwnerProfile>[0]){return <Suspense fallback={<main aria-busy="true" className="mx-auto w-full max-w-3xl p-4"><Skeleton className="h-48 w-full"/></main>}><OwnerProfile {...props}/></Suspense>;}
