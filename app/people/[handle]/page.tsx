import type { Metadata } from "next";
import Link from "next/link";
import { Pencil } from "lucide-react";
import { currentUser } from "@/lib/supabase/server";
import { RedirectSuccessToast } from "@/app/components/action-toast";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { publishedPreview, publicProfileHref } from "@/lib/public-profile";
import { loadPublishedPublicProfile } from "@/lib/load-public-profile";
import { personData, profileSeo, publicMetadata, unpublishedProfileMetadata } from "@/lib/public-seo";
import { ProfileCard } from "@/app/profile/profile-card";
import { JsonLd } from "@/app/components/json-ld";
import { Skeleton } from "@/app/components/skeleton";

type Props = { params: Promise<{ handle: string }>; searchParams: Promise<{ saved?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params;
  await connection();
  const profile = await loadPublishedPublicProfile(handle);
  const seo = profile ? profileSeo(profile) : null;
  if (!seo) return unpublishedProfileMetadata();
  return {
    ...publicMetadata(seo.title, seo.description, seo.path, undefined, `${seo.name} · DrashX`),
    robots: { index: true, follow: true },
  };
}

async function OwnerEdit({handle,saved}:{handle:string;saved:boolean}){
  const {supabase,user}=await currentUser();
  if(!supabase||!user)return null;
  // Match the signed-in owner's own consented handle, never a caller-supplied user id.
  const own=await supabase.from("public_profile_drafts").select("handle,published,publication_consent_at").eq("user_id",user.id).maybeSingle();
  if(own.error||!own.data||publicProfileHref(own.data)!==`/people/${encodeURIComponent(handle)}`)return null;
  return <div className="flex justify-end pb-2">{saved&&<RedirectSuccessToast message="Profile saved." parameter="saved"/>}<Link href="/profile" prefetch={false} className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-medium text-md-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><Pencil className="size-4" aria-hidden="true"/>Edit</Link></div>;
}
async function PublicProfile({params,searchParams}: Props) {
  const {handle}=await params;
  if(!/^[a-z][a-z0-9-]{2,29}$/.test(handle))notFound();
  await connection();
  const data=await loadPublishedPublicProfile(handle);
  if(!data)notFound();
  const person=personData(data);
  return <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">{person&&<JsonLd value={person}/>}<Suspense fallback={null}><OwnerEdit handle={handle} saved={(await searchParams).saved==="1"}/></Suspense><ProfileCard preview={publishedPreview(data)} publicHeading/></main>;
}

export default function Page(props: Props){
  return <Suspense fallback={<main aria-busy="true" className="mx-auto w-full max-w-3xl p-4"><Skeleton className="h-48 w-full"/></main>}><PublicProfile {...props}/></Suspense>;
}
