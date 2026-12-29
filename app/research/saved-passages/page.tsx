import {Suspense} from "react";
import {notFound,redirect} from "next/navigation";
import {currentUser} from "@/lib/supabase/server";
import {personalMarksEnabled,personalMarksAvailable} from "@/lib/personal-reading-marks-server";
import {pageFrame} from "@/app/components/page-frame";
import {PageHeader} from "@/app/components/page-header";
import {noindexPublicMetadata} from "@/lib/public-page-metadata";
import {SavedPassages} from "./saved-passages";
export const metadata=noindexPublicMetadata("Saved passages · DrashX","Your private bookmarks and highlights.","/research/saved-passages");
export default function Page(){
 return <main className={pageFrame()}><PageHeader title="Saved passages" back={{href:"/research/resources",label:"Back to Resources"}}/><Suspense fallback={<p className="text-sm text-fg-secondary" role="status">Loading saved passages…</p>}><PrivatePage/></Suspense></main>;
}
async function PrivatePage(){
  if(!personalMarksEnabled())notFound();
  const {user,supabase}=await currentUser();
  if(!user||user.is_anonymous)redirect("/login?next=%2Fresearch%2Fsaved-passages");
  if(!await personalMarksAvailable(supabase))notFound();
  return <SavedPassages/>;
}
