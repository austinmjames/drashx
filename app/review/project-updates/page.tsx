import { pageTitleClass } from "@/app/components/page-header";
import {PendingSubmitButton} from "@/app/components/pending-submit-button";
import {Suspense} from "react";
import type {Metadata} from "next";
import Link from "next/link";
import {redirect} from "next/navigation";
import {Bell,ChevronRight,Megaphone,MessageCircle} from "lucide-react";
import {currentUser} from "@/lib/supabase/server";
import {decodeCommunityEvents,discussionCursor} from "@/lib/project-announcement-discussion";
import {PageBackLink,pageBackTitleRowClass} from "@/app/components/page-back-link";
import {Skeleton} from "@/app/components/skeleton";
import {StatusNotice} from "@/app/components/status-notice";
import {ReviewStateCard} from "../review-state-card";
import {openCommunityNotification} from "./actions";
export const metadata:Metadata={title:"Project updates · DrashX",robots:{index:false,follow:false}};
const pageSize=20;
async function Content({searchParams}:{searchParams:Promise<Record<string,unknown>>}){
 const [params,{supabase,user}]=await Promise.all([searchParams,currentUser()]);if(!user||!supabase)redirect("/login?next=/review/project-updates");
 const cursor=discussionCursor(params.before,params.beforeId);
 if(!cursor)redirect("/review/project-updates");
 const result=await supabase.rpc("my_project_community_notifications",{p_before:cursor.before,p_before_id:cursor.id,p_limit:pageSize});
 const page=result.error?null:decodeCommunityEvents(result.data),items=page?.items.slice(0,pageSize)??[],last=items.at(-1);
 return <main className="mx-auto grid w-full max-w-3xl min-w-0 flex-1 content-start gap-3 px-4 py-6 sm:px-6">
   <header className="grid gap-1"><div className={pageBackTitleRowClass}><PageBackLink href="/review" label="Back to Review"/><Bell className="size-5 text-md-primary" aria-hidden="true"/><h1 className={pageTitleClass}>Project updates{page&&page.unread>0&&<span className="ms-2 text-sm font-normal text-fg-secondary">({page.unread} unread)</span>}</h1></div><p className="text-sm text-fg-secondary">New announcements from projects you follow, comments on your projects and replies to your public comments.</p></header>
   {params.notice==="unavailable"&&<p role="status" className="rounded-lg bg-md-surface-container p-3 text-sm">This update is no longer available.</p>}
   {!page?<StatusNotice tone="error">Project update notifications are unavailable right now.</StatusNotice>:items.length===0?<ReviewStateCard>No project updates yet.</ReviewStateCard>:<ul aria-label="Project update notifications" className="divide-y divide-border-subtle">
    {items.map(e=><li key={e.id}><form action={openCommunityNotification}><input type="hidden" name="event" value={e.id}/>
      <PendingSubmitButton preserveContent pendingLabel="Opening update…" className="flex min-h-14 w-full min-w-0 items-start gap-3 rounded-xl px-2 py-3 text-start hover:bg-md-surface-container focus-visible:outline-2 focus-visible:outline-focus-ring">
       <span className="grid size-9 shrink-0 place-items-center rounded-full bg-md-surface-high text-fg-secondary">{e.kind==="update"?<Megaphone className="size-4" aria-hidden="true"/>:<MessageCircle className="size-4" aria-hidden="true"/>}</span>
       <span className="grid min-w-0 flex-1 gap-1"><span className="flex items-center gap-1.5 text-sm font-semibold wrap-anywhere">{e.kind==="update"?"New project update":"Project has a comment"}{e.readAt===null&&<span className="size-2 shrink-0 rounded-full bg-md-primary" aria-label="Unread"/>}</span>
        <span dir="auto" className="text-sm wrap-anywhere">{e.projectTitle} · {e.announcementTitle}</span>
        <time className="text-xs text-fg-secondary" dateTime={e.createdAt}>{new Intl.DateTimeFormat("en",{dateStyle:"medium",timeZone:"UTC"}).format(new Date(e.createdAt))}</time></span>
       <ChevronRight className="mt-2 size-4 shrink-0 text-fg-secondary rtl:rotate-180" aria-hidden="true"/>
      </PendingSubmitButton></form></li>)}
   </ul>}
   <nav aria-label="Project update pages" className="flex justify-between gap-2">{cursor.before&&<Link className="inline-flex min-h-11 items-center px-2 text-sm text-md-primary" href="/review/project-updates">First page</Link>}{page&&page.items.length>pageSize&&last&&<Link className="ms-auto inline-flex min-h-11 items-center gap-1 px-2 text-sm text-md-primary" href={"/review/project-updates?"+new URLSearchParams({before:last.createdAt,beforeId:last.id})}>Older updates <ChevronRight className="size-4 rtl:rotate-180" aria-hidden="true"/></Link>}</nav>
 </main>;
}
export default function Page(props:{searchParams:Promise<Record<string,unknown>>}){
 return <Suspense fallback={<main aria-busy="true" className="mx-auto grid w-full max-w-3xl gap-3 p-4"><h1 className={pageTitleClass}>Project updates</h1><Skeleton className="h-20 w-full"/><Skeleton className="h-20 w-full"/></main>}><Content {...props}/></Suspense>;
}
