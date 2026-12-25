import { pageTitleClass } from "@/app/components/page-header";
import {PendingSubmitButton} from "@/app/components/pending-submit-button";
import {Suspense} from "react";
import type {Metadata} from "next";
import Link from "next/link";
import {redirect} from "next/navigation";
import {Bell,ChevronRight,Megaphone,MessageCircle,UsersRound} from "lucide-react";
import {segmentClass,segmentTrackClass} from "@/app/components/segment-class";
import {readProjectActivitySummary} from "@/lib/project-announcement-discussion-server";
import {decodeFollowingStatusPage} from "@/lib/following-status";
import {FollowingStatusList} from "./following-status-list";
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
 const [params,{supabase,user}]=await Promise.all([searchParams,currentUser()]);
 const following=params.view==="following";
 const path="/review/project-updates",href=following?path+"?view=following":path;
 if(!user||!supabase)redirect("/login?next="+encodeURIComponent(href));
 const summary=await readProjectActivitySummary(),followingEnabled=!!summary?.following;
 if(following&&!followingEnabled)redirect(path);
 if(!following&&followingEnabled&&!summary?.enabled)redirect(path+"?view=following");
 const cursor=discussionCursor(params.before,params.beforeId);
 if(!cursor)redirect(href);
 const result=await supabase.rpc(following?"my_following_status_notifications":"my_project_community_notifications",{p_before:cursor.before,p_before_id:cursor.id,p_limit:pageSize});
 const page=!following&&!result.error?decodeCommunityEvents(result.data):null;
 const followingPage=following&&!result.error?decodeFollowingStatusPage(result.data):null;
 const items=page?.items.slice(0,pageSize)??[],followingItems=followingPage?.items.slice(0,pageSize)??null;
 const activePage=following?followingPage:page,last=(following?followingItems:items)?.at(-1);
 const nextHref=last?path+"?"+new URLSearchParams({...(following?{view:"following"}:{}),before:last.createdAt,beforeId:last.id}):href;
 return <main className="mx-auto grid w-full max-w-3xl min-w-0 flex-1 content-start gap-3 px-4 py-6 sm:px-6">
   <header className="grid gap-1"><div className={pageBackTitleRowClass}><PageBackLink href="/review" label="Back to Review"/><Bell className="size-5 text-fg-primary" aria-hidden="true"/><h1 className={pageTitleClass}>{followingEnabled?(summary?.enabled?"Updates":"Following updates"):"Project updates"}{activePage&&activePage.unread>0&&<span className="ms-2 text-sm font-normal text-fg-secondary">({activePage.unread} unread)</span>}</h1></div></header>
   {followingEnabled&&summary?.enabled&&<nav aria-label="Update type" className={`${segmentTrackClass} flex w-full max-w-sm`}>
    <Link prefetch={false} href={path} aria-current={!following?"page":undefined} className={`${segmentClass} flex-1`}><Megaphone className="size-4 shrink-0" aria-hidden="true"/>Projects{summary.unread>0&&<span aria-label={summary.unread+" unread"}>({summary.unread>99?"99+":summary.unread})</span>}</Link>
    <Link prefetch={false} href={path+"?view=following"} aria-current={following?"page":undefined} className={`${segmentClass} flex-1`}><UsersRound className="size-4 shrink-0" aria-hidden="true"/>Following{summary.following!.unread>0&&<span aria-label={summary.following!.unread+" unread"}>({summary.following!.unread>99?"99+":summary.following!.unread})</span>}</Link>
   </nav>}
   {params.notice==="unavailable"&&<StatusNotice tone="warning">This update is no longer available.</StatusNotice>}
   {following?<FollowingStatusList items={followingItems}/>:!page?<StatusNotice tone="error">Project update notifications are unavailable right now.</StatusNotice>:items.length===0?<ReviewStateCard>No project updates yet.</ReviewStateCard>:<ul aria-label="Project update notifications" className="divide-y divide-border-subtle">
    {items.map(e=><li key={e.id}><form action={openCommunityNotification}><input type="hidden" name="event" value={e.id}/>
      <PendingSubmitButton preserveContent pendingLabel="Opening update…" className="flex min-h-14 w-full min-w-0 items-start gap-3 rounded-xl px-2 py-3 text-start hover:bg-md-surface-container focus-visible:outline-2 focus-visible:outline-focus-ring">
       <span className="grid size-9 shrink-0 place-items-center rounded-full bg-md-surface-high text-fg-secondary">{e.kind==="update"?<Megaphone className="size-4" aria-hidden="true"/>:<MessageCircle className="size-4" aria-hidden="true"/>}</span>
       <span className="grid min-w-0 flex-1 gap-1"><span className="flex items-center gap-1.5 text-sm font-semibold wrap-anywhere">{e.kind==="update"?"New project update":"Project has a comment"}{e.readAt===null&&<span className="size-2 shrink-0 rounded-full bg-inverted" aria-label="Unread"/>}</span>
        <span dir="auto" className="text-sm wrap-anywhere">{e.projectTitle} · {e.announcementTitle}</span>
        <time className="text-xs text-fg-secondary" dateTime={e.createdAt}>{new Intl.DateTimeFormat("en",{dateStyle:"medium",timeZone:"UTC"}).format(new Date(e.createdAt))}</time></span>
       <ChevronRight className="mt-2 size-4 shrink-0 text-fg-secondary rtl:rotate-180" aria-hidden="true"/>
      </PendingSubmitButton></form></li>)}
   </ul>}
   <nav aria-label={following?"Following update pages":"Project update pages"} className="flex justify-between gap-2">{cursor.before&&<Link className="inline-flex min-h-11 items-center px-2 text-sm text-fg-primary" href={href}>First page</Link>}{activePage&&activePage.items.length>pageSize&&last&&<Link className="ms-auto inline-flex min-h-11 items-center gap-1 px-2 text-sm text-fg-primary" href={nextHref}>Older updates <ChevronRight className="size-4 rtl:rotate-180" aria-hidden="true"/></Link>}</nav>
 </main>;
}
export default function Page(props:{searchParams:Promise<Record<string,unknown>>}){
 return <Suspense fallback={<main aria-busy="true" className="mx-auto grid w-full max-w-3xl gap-3 p-4"><h1 className={pageTitleClass}>Project updates</h1><Skeleton className="h-20 w-full"/><Skeleton className="h-20 w-full"/></main>}><Content {...props}/></Suspense>;
}
