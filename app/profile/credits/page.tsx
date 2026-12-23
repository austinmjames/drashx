import type {Metadata} from "next";
import {redirect} from "next/navigation";
import {Suspense} from "react";
import Link from "next/link";
import {currentUser} from "@/lib/supabase/server";
import {decodeBookCreditManager} from "@/lib/book-credit-manager";
import {loadPublicationCredit,loadProjectCreditSettings} from "@/lib/publication-credit-data";
import {PageBackLink,pageBackTitleRowClass} from "@/app/components/page-back-link";
import {StatusNotice} from "@/app/components/status-notice";
import {RedirectSuccessToast} from "@/app/components/action-toast";
import {PublicationCredit} from "../publication-credit";
import {ProjectCreditChoices} from "../project-credit-choices";
import {BookCreditManager} from "./credit-manager";
export const metadata:Metadata={title:"Manage credits · DrashX",robots:{index:false,follow:false}};
async function Content({searchParams}:{searchParams:Promise<{saved?:string;error?:string;creditSaved?:string;projectCreditSaved?:string}>}){
 const params=await searchParams;
 const {supabase,user}=await currentUser();if(!supabase||!user)redirect("/login?next=/profile/credits");
 const result=await supabase.rpc("my_book_credit_manager");
 const state=!result.error?decodeBookCreditManager(result.data):null;
 const legacy=!state||!state.enabled?await Promise.all([loadPublicationCredit(supabase),loadProjectCreditSettings(supabase),supabase.from("profiles").select("collaboration_name").eq("id",user.id).maybeSingle()]):null;
 return <main className="mx-auto grid w-full max-w-3xl min-w-0 content-start gap-4 px-3 py-4 sm:px-6 sm:py-6">
   <header className="grid gap-1"><div className={pageBackTitleRowClass}><PageBackLink href="/profile" label="Back to profile"/><h1 className="text-2xl font-semibold">Manage credits</h1></div>
   <p className="text-sm text-fg-secondary">Choose the names and roles that appear in future book credits. This does not publish your profile or change your project permissions.</p></header>
   {params.saved==="1"&&<RedirectSuccessToast message="Book credits saved." parameter="saved"/>}
   {params.creditSaved==="1"&&<RedirectSuccessToast message="Book credits saved." parameter="creditSaved"/>}
   {params.projectCreditSaved==="1"&&<RedirectSuccessToast message="Project credit saved." parameter="projectCreditSaved"/>}
   {params.error&&<StatusNotice tone="error">{params.error==="invalid"?"Check the credit details and try again.":"Your changes were not saved. The choices or access may have changed. Review and try again."}</StatusNotice>}
   {state&&(state.enabled||state.initialized)?<BookCreditManager key={state.revision} state={state}/>:<>
      <StatusNotice tone="warning">The new credit manager is temporarily unavailable. Existing credit choices remain intact.</StatusNotice>
      {legacy?.[0]&&<PublicationCredit key={legacy[0].revision} value={legacy[0]} name={legacy[2]?.data?.collaboration_name??null}/>}
      {legacy?.[1]&&<ProjectCreditChoices settings={legacy[1]}/>}
      {!legacy?.[0]&&!legacy?.[1]&&<Link href="/profile" className="min-h-11 w-fit text-md-primary underline">Return to profile</Link>}
   </>}
 </main>;
}
export default function Page(props:{searchParams:Promise<{saved?:string;error?:string;creditSaved?:string;projectCreditSaved?:string}>}){
 return <Suspense fallback={<main aria-busy="true" role="status" className="mx-auto grid max-w-3xl w-full gap-3 p-4"><div className="h-8 w-40 rounded bg-md-surface-container"/><div className="h-24 rounded-2xl bg-md-surface-container"/><div className="h-36 rounded-2xl bg-md-surface-container"/><span className="sr-only">Loading credits</span></main>}><Content {...props}/></Suspense>;
}
