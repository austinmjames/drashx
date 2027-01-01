import type {Metadata} from "next";
import {Suspense} from "react";
import {notFound,redirect} from "next/navigation";
import {connection} from "next/server";
import {pageFrame} from "@/app/components/page-frame";
import {PageHeader} from "@/app/components/page-header";
import {PageLoading} from "@/app/components/page-loading";
import {StatusNotice} from "@/app/components/status-notice";
import {currentUser} from "@/lib/supabase/server";
import {feedbackEnabled,readMyFeedback} from "@/lib/feedback-server";
import {feedbackSurfaces,type FeedbackSurface} from "@/lib/voluntary-feedback";
import {FeedbackForm} from "./feedback-form";

type Search=Promise<{about?:string|string[]}>;
export const metadata:Metadata={title:"Feedback · DrashX",robots:{index:false,follow:false}};
async function Content({searchParams}:{searchParams:Search}){
 await connection();
 const enabled=feedbackEnabled();
 const [{user},{about},mine]=await Promise.all([currentUser(),searchParams,readMyFeedback(true)]);
 if(!user){if(!enabled)notFound();redirect("/login?next=/settings/feedback");}
 if(!enabled&&!mine)notFound();
 const surface=feedbackSurfaces.find(one=>one===about)??"other" satisfies FeedbackSurface;
 return <main className={pageFrame()}><PageHeader title="Feedback" back={{href:"/settings?section=help",label:"Back to Settings"}}/>
  {mine?<FeedbackForm key={mine.feedback.revision} feedback={mine.feedback} about={surface}/>:<StatusNotice tone="error" retry>Your feedback could not be loaded.</StatusNotice>}
 </main>;
}
export default function Page({searchParams}:{searchParams:Search}){return <Suspense fallback={<PageLoading title="Feedback" back shape="list"/>}><Content searchParams={searchParams}/></Suspense>;}
