import {Suspense} from "react";
import {notFound,redirect} from "next/navigation";
import {currentUser} from "@/lib/supabase/server";
import {personalMarksEnabled,personalMarksAvailable} from "@/lib/personal-reading-marks-server";
import {pageFrame} from "@/app/components/page-frame";
import {PageHeader} from "@/app/components/page-header";
import {Skeleton} from "@/app/components/skeleton";
import {noindexPublicMetadata} from "@/lib/public-page-metadata";
import {SavedPassages} from "./saved-passages";
export const metadata=noindexPublicMetadata("Saved passages · DrashX","Your private bookmarks and highlights.","/research/saved-passages");
export default function Page(){
 return <main className={pageFrame()}><PageHeader title="Saved passages" back={{href:"/research/resources",label:"Back to Resources"}}/><Suspense fallback={<div role="status" aria-label="Loading saved passages" className="grid gap-2">{[0,1,2].map(row=><Skeleton key={row} className="h-11 w-full"/>)}</div>}><PrivatePage/></Suspense></main>;
}
async function PrivatePage(){
  if(!personalMarksEnabled())notFound();
  const {user,supabase}=await currentUser();
  if(!user||user.is_anonymous)redirect("/login?next=%2Fresearch%2Fsaved-passages");
  if(!await personalMarksAvailable(supabase))notFound();
  return <SavedPassages/>;
}
