import { StatusNotice } from "@/app/components/status-notice";
import { segmentClass, segmentTrackClass } from "@/app/components/segment-class";
import {readMessageSettings} from "@/lib/direct-messages-server";
import {MessagesLink} from "@/app/messages/messages-link";
import { PageHeader } from "@/app/components/page-header";
import { PageLoading } from "@/app/components/page-loading";
import {PendingSubmitButton} from "@/app/components/pending-submit-button";
import {IdentityCardTrigger} from "@/app/components/identity-card-provider";
import {memberNames} from "@/lib/collaboration-identity";
import { PendingRouteLink } from "@/app/components/pending-route-link";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Bell, ChevronRight, FileText, MessageSquareCheck } from "lucide-react";
import { redirect } from "next/navigation";
import {readProjectActivitySummary} from "@/lib/project-announcement-discussion-server";
import { currentUser } from "@/lib/supabase/server";
import { currentReaderProjects } from "@/lib/reader-projects";
import { decodeActivitySummary,decodeReviewSummary } from "@/lib/personal-review-server";
import { reviewFiltersAvailable, nestedRepliesAvailable,replyBranchStatus } from "@/lib/reply-thread-feature";

import { parseReviewQuery, reviewHref, reviewAnchor,reviewSource,validReviewId,reviewFilterStatus,reviewAuthorOptions,reviewWithoutCursor,type ReviewQuery,type ReviewRow,type ReviewSource,type MentionTarget } from "@/lib/personal-review";
import { NotificationFilters, ReviewRetry } from "./notification-filters";
import { ReviewScopeRedirect } from "./project-filter";
import { ReviewStateCard } from "./review-state-card";
import { currentProjectResume, projectResumeCookie } from "@/lib/project-resume";
import { openReviewReply } from "./action";

export const metadata:Metadata={title:"Review",robots:{index:false,follow:false}};
const pageSize=10;
const tabClass=`${segmentClass} flex-1`;
type ActivityRow=Omit<ReviewRow,"book_slug"|"book_title"|"chapter_number"|"verse_number"|"commentary_id"|"commentary_title"|"reply_author_id"|"edited_at"> & {
 source_kind:ReviewSource;book_slug:string|null;book_title:string|null;chapter_number:number|null;verse_number:number|null;
 commentary_id:number|null;article_id:number|null;item_title:string;reply_author_id:string|null;direct_reply:boolean;
};
function normalizeLegacy(row:ReviewRow):ActivityRow{return {...row,source_kind:"commentary",article_id:null,item_title:row.commentary_title,direct_reply:false};}
function isActivityRow(value:unknown,project:string,projectId:number):value is ActivityRow{
 if(!value||typeof value!=="object")return false;
 const row=value as Record<string,unknown>,kind=reviewSource(row.source_kind);
 return !!kind&&row.project_slug===project&&validReviewId(row.project_id)===projectId&&!!validReviewId(row.reply_id)
  &&typeof row.item_title==="string"&&typeof row.reply_snippet==="string"&&typeof row.project_title==="string"
  &&typeof row.created_at==="string"&&Number.isFinite(Date.parse(row.created_at))
  &&(kind==="article"?!!validReviewId(row.article_id):typeof row.book_title==="string"&&!!validReviewId(row.chapter_number)&&!!validReviewId(row.verse_number)&&!!validReviewId(row.commentary_id));
}
function withoutCursor(query:ReviewQuery,mode:ReviewQuery["mode"]):ReviewQuery{return {mode,project:query.project};}
export default function ReviewPage({searchParams}:{searchParams:Promise<Record<string,unknown>>}){
 return <Suspense fallback={<PageLoading title="Review" shape="list" />}><ReviewBody searchParams={searchParams}/></Suspense>;
}
async function ReviewBody({searchParams}:{searchParams:Promise<Record<string,unknown>>}){
 const [params,{supabase,user},projects,resume]=await Promise.all([searchParams,currentUser(),currentReaderProjects(),currentProjectResume()]);if(!supabase||!user)redirect("/login?next=%2Freview");
 const [community,messages]=await Promise.all([readProjectActivitySummary(),readMessageSettings()]);
 const messagesLink=messages?<MessagesLink unread={messages.unread}/>:null;
 const following=community?.following,projectUnread=community?.enabled?community.unread:0,updateUnread=projectUnread+(following?.unread??0);
 const updatesLink=community?.enabled||following?<Link prefetch={false} href={community?.enabled?"/review/project-updates":"/review/project-updates?view=following"} aria-label={following?["Updates",...(projectUnread?[projectUnread+" unread project updates"]:[]),...(following.unread?[following.unread+" unread status updates"]:[])].join(", "):undefined} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-medium text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><Bell className="size-4" aria-hidden="true"/>{following?"Updates":"Project updates"}{updateUnread>0&&<span className="rounded-full bg-inverted px-1.5 py-0.5 text-xs text-fg-inverted">{updateUnread}</span>}</Link>:null;
 const links=<>{messagesLink}{updatesLink}</>;
 let query=parseReviewQuery(params);
 const enabled=await nestedRepliesAvailable(supabase);
 if(!enabled&&query.mode==="activity"){const legacy=withoutCursor(query,"mentions");if(query.status||query.user)redirect(reviewHref(legacy));query=legacy;}
 let projectId:number|null=null;let unavailable=false;
 if(!query.project && params.project===undefined)return <main className="mx-auto w-full max-w-3xl px-4 py-4 sm:px-6 sm:py-6"><PageHeader title="Review" actions={links}/>{projects.length?<ReviewScopeRedirect projects={projects} resumeSlug={resume?.project.slug??null} resumeHref={resume?.href??null} storageKey={projectResumeCookie(user.id)+":rail"} initialPath="/review" mode={query.mode}/>:<div className="mt-4"><ReviewStateCard>Create or select a project to review its replies.</ReviewStateCard></div>}</main>;
 if(!query.project)unavailable=true;
 if(query.project){if(!projects.some(p=>p.slug===query.project))unavailable=true;else {const {data,error}=await supabase.from("projects").select("id").eq("slug",query.project).maybeSingle();projectId=validReviewId(data?.id);if(error||!projectId)unavailable=true;}}
 let unified=false;
 let filtered=false,branchAware=false;
 let authors:{value:string;label:string}[]=[];
 let summary=null as ReturnType<typeof decodeReviewSummary>;
 let rows:ActivityRow[]=[];
 let failed=false;
 if(!unavailable&&projectId&&query.project){
  if(enabled){
   const activityQuery={...query,mode:(query.mode==="unresolved"?"unresolved":"activity") as ReviewQuery["mode"]};
   if(activityQuery.before&&!activityQuery.beforeKind){delete activityQuery.before;delete activityQuery.beforeId;}
   const supportsFilters=await reviewFiltersAvailable(supabase);
   if(supportsFilters){
    const branchStatus=await replyBranchStatus(supabase),branch=branchStatus==="enabled";branchAware=branch;
    if(branchStatus==="unavailable"){unified=true;filtered=true;failed=true;query=activityQuery;}
    else {
    const [s,p,a]=await Promise.all([supabase.rpc(branch?"review_branch_summary":"review_activity_summary",{p_project:projectId}),supabase.rpc(branch?"review_branch_filtered_page":"review_filtered_page",{p_mode:activityQuery.mode,p_status:reviewFilterStatus(activityQuery),p_project:projectId,p_author:activityQuery.user??null,p_before:activityQuery.before??null,p_before_kind:activityQuery.beforeKind??null,p_before_id:activityQuery.beforeId??null,p_limit:pageSize+1}),supabase.rpc(branch?"review_branch_filtered_authors":"review_filtered_authors",{p_mode:activityQuery.mode,p_project:projectId})]);
    const missing=[s.error,p.error,a.error].some(error=>error&&["PGRST202","42883"].includes(error.code));
    if(!missing||branch){
     unified=true;filtered=true;query=activityQuery;
     summary=!s.error?decodeActivitySummary(s.data):null;
     const options=!a.error?reviewAuthorOptions(a.data):null;
     if(options)authors=options;
     if(!p.error&&Array.isArray(p.data)&&p.data.every(row=>isActivityRow(row,query.project!,projectId!)))rows=p.data;
     else failed=true;
     failed ||= !summary||!options;
    }
    }
   }
   if(!unified){
    // A missing/disabled filter schema returns to a known unfiltered first
    // page rather than reusing a cursor from a different result set.
    if(activityQuery.status||activityQuery.user){
     delete activityQuery.status;delete activityQuery.user;delete activityQuery.before;delete activityQuery.beforeId;delete activityQuery.beforeKind;
     redirect(reviewHref(activityQuery));
    }
    const [s,p]=await Promise.all([supabase.rpc("review_activity_summary",{p_project:projectId}),supabase.rpc("review_activity_page",{p_mode:activityQuery.mode,p_project:projectId,p_before:activityQuery.before??null,p_before_kind:activityQuery.beforeKind??null,p_before_id:activityQuery.beforeId??null,p_limit:pageSize+1})]);
    const missing=[s.error,p.error].some(error=>error&&["PGRST202","42883"].includes(error.code));
    if(!missing){
     unified=true;query=activityQuery;
     summary=!s.error?decodeActivitySummary(s.data):null;
     if(!p.error&&Array.isArray(p.data)&&p.data.every(row=>isActivityRow(row,query.project!,projectId!)))rows=p.data;
     else failed=true;
     failed ||= !summary;
    }
   }
  }
  if(!unified){
   if(query.status||query.user)redirect(reviewHref(withoutCursor(query,query.mode==="unresolved"?"unresolved":"mentions")));
   if(query.mode==="activity"||query.beforeKind)query=withoutCursor(query,query.mode==="unresolved"?"unresolved":"mentions");
   const [s,p]=await Promise.all([supabase.rpc("personal_review_summary",{p_project:projectId}),supabase.rpc("personal_review_page",{p_mode:query.mode,p_project:projectId,p_before:query.before??null,p_before_id:query.beforeId??null,p_limit:pageSize+1})]);
   summary=!s.error?decodeReviewSummary(s.data):null;
   rows=Array.isArray(p.data)?(p.data as ReviewRow[]).filter(r=>r.project_slug===query.project).map(normalizeLegacy):[];
   failed=!summary||!!p.error;
  }
 }
 const shown=rows.slice(0,pageSize);
 const labels=new Map<string,string>(),aliases=new Map<string,string>();
 await Promise.all([...new Set(shown.map(r=>r.project_id))].map(async id=>{const [c,n]=await Promise.all([supabase.rpc("review_mention_candidates",{p_project:id}),supabase.rpc("studio_member_names",{p_project:id})]);if(!c.error&&Array.isArray(c.data))for(const row of c.data as MentionTarget[]){if(typeof row.label==="string"&&typeof row.user_id==="string"){labels.set(`${id}:${row.user_id}`,row.label);aliases.set(`${id}:${row.user_id}`,row.label);}}if(!n.error)for(const [user,name] of memberNames(n.data))labels.set(`${id}:${user}`,name);}));
 const last=shown.at(-1);
 const otherMode=unified?"activity":"mentions";
 const activeStatus=reviewFilterStatus(query);
 const tabQuery=(mode:ReviewQuery["mode"])=>({mode,project:query.project,...(filtered&&query.user?{user:query.user}:{})});
 return <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-3 px-4 py-4 sm:px-6 sm:py-6">
  <PageHeader title="Review" actions={links}/>
  <nav aria-label="Review filters" className={`${segmentTrackClass} flex`}>
    <PendingRouteLink className={tabClass} href={reviewHref(tabQuery("unresolved"))} prefetch={false} aria-current={query.mode==="unresolved"?"page":undefined}>{filtered?"My commentary":"Unresolved"}{summary?` (${summary.unresolved})`:""}</PendingRouteLink>
    <PendingRouteLink className={tabClass} href={reviewHref(tabQuery(otherMode))} prefetch={false} aria-current={query.mode!=="unresolved"?"page":undefined}>{unified?"Mentions & replies":"Mentions"}{summary?` (${summary.mentions})`:""}</PendingRouteLink>
  </nav>
  {filtered&&!failed&&<NotificationFilters query={query} authors={authors} branchResolution={branchAware}/>}
  <p className="sr-only">{query.mode==="unresolved"?(filtered&&activeStatus==="all"?"All replies on your commentary in this project, including resolved.":"Unresolved replies on your commentary in this project."):unified?(branchAware?"Mentions and direct replies in this project, excluding resolved branches.":filtered&&activeStatus==="unresolved"?"Unresolved commentary mentions and direct replies. Article replies appear under All.":"Mentions and direct replies in this project, including read and resolved items."):"Replies in this project that tagged you, including read and resolved replies."}</p>

  {params.notice==="unavailable"&&<StatusNotice tone="warning">That reply is no longer available in your review queue.</StatusNotice>}
  {unavailable?<ReviewStateCard>This project is not available. Choose another project.</ReviewStateCard>:failed?<ReviewRetry/>:shown.length===0?<ReviewStateCard caughtUp={query.mode==="unresolved"&&!(filtered&&(query.user||query.status))}>{filtered&&(query.user||query.status)?"No replies match these filters.":query.mode==="unresolved"?"All caught up.":unified?"No mentions or direct replies yet.":"No replies have mentioned you yet."}</ReviewStateCard>:<ul aria-label="Review items" className="divide-y divide-border-subtle">
    {shown.map(row=><li key={reviewAnchor(row.reply_id,row.source_kind)} id={reviewAnchor(row.reply_id,row.source_kind)} data-review-source={row.source_kind} className="scroll-mt-24"><form action={openReviewReply}>
      <input type="hidden" name="reply" value={row.reply_id}/><input type="hidden" name="mode" value={query.mode}/>{unified&&<input type="hidden" name="activitySource" value={row.source_kind}/>}
      {query.project&&<input type="hidden" name="project" value={query.project}/>} {filtered&&<input type="hidden" name="reviewFiltered" value="1"/>}{filtered&&query.status&&<input type="hidden" name="status" value={query.status}/>}{filtered&&query.user&&<input type="hidden" name="user" value={query.user}/>} {query.before&&<input type="hidden" name="before" value={query.before}/>} {query.beforeId&&<input type="hidden" name="beforeId" value={query.beforeId}/>} {query.beforeKind&&<input type="hidden" name="beforeKind" value={query.beforeKind}/>}
      <PendingSubmitButton preserveContent pendingLabel="Opening reply…" className="flex min-h-14 w-full min-w-0 items-start gap-3 rounded-xl px-2 py-3 text-start hover:bg-md-surface-container focus-visible:outline-2 focus-visible:outline-focus-ring">
        <span className="mt-1 grid size-9 shrink-0 place-items-center rounded-full bg-md-surface-high text-fg-secondary">{row.source_kind==="article"?<FileText className="size-4" aria-hidden="true"/>:<MessageSquareCheck className="size-4" aria-hidden="true"/>}</span><span className="grid min-w-0 flex-1 gap-1">
          <span className="flex flex-wrap items-center gap-1.5 text-sm font-semibold wrap-anywhere">{row.source_kind==="article"?row.item_title:`${row.book_title} ${row.chapter_number}:${row.verse_number}`} {!row.read_at&&<span className="size-2 rounded-full bg-inverted" aria-label="Unread"/>}{row.resolved_at&&<span className="text-xs font-normal text-status-confirm">Resolved</span>}</span>
          {process.env.DRASHX_IDENTITY_CARDS_ENABLED!=="1"&&<span className="text-xs text-fg-secondary wrap-anywhere">{labels.get(`${row.project_id}:${row.reply_author_id}`)??"Project collaborator"}</span>}
          <span className="line-clamp-1 text-xs text-fg-secondary">{row.source_kind==="article"?"Article":row.item_title}{unified&&row.direct_reply?" · Reply to you":unified&&row.mentioned?" · Mention":""}</span>
          <span className="line-clamp-2 text-sm wrap-anywhere">{row.reply_snippet}</span>
        </span><ChevronRight aria-hidden="true" className="mt-2 size-4 shrink-0 text-fg-secondary rtl:rotate-180"/>
      </PendingSubmitButton>
    </form>{process.env.DRASHX_IDENTITY_CARDS_ENABLED==="1"&&<div className="ms-14 pb-2 text-xs text-fg-secondary"><IdentityCardTrigger username={aliases.get(`${row.project_id}:${row.reply_author_id}`)}>{labels.get(`${row.project_id}:${row.reply_author_id}`)??"Project collaborator"}</IdentityCardTrigger></div>}</li>)}
  </ul>}
  {!failed&&<div className="flex justify-between gap-2">{query.before&&<Link className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring" href={reviewHref(reviewWithoutCursor(query))} prefetch={false}>First page</Link>}{rows.length>pageSize&&last&&<Link className="ms-auto inline-flex min-h-11 items-center gap-1 rounded-lg px-3 text-sm text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring" href={reviewHref({...query,before:last.created_at,beforeId:last.reply_id,beforeKind:unified?last.source_kind:undefined})} prefetch={false}>Next <ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180"/></Link>}</div>}
 </main>;
}
