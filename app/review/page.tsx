import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CheckCircle2, ChevronRight, MessageSquareCheck } from "lucide-react";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { currentReaderProjects } from "@/lib/reader-projects";
import { decodeReviewSummary } from "@/lib/personal-review-server";
import { parseReviewQuery, reviewHref, validReviewId, type ReviewRow, type MentionTarget } from "@/lib/personal-review";
import { ReviewScopeRedirect } from "./project-filter";
import { currentProjectResume, projectResumeCookie } from "@/lib/project-resume";
import { openReviewReply } from "./action";

export const metadata:Metadata={title:"Review",robots:{index:false,follow:false}};
const pageSize=20;
const tabClass="flex min-h-11 flex-1 min-w-0 items-center justify-center gap-1 rounded-full px-2 py-1.5 text-center text-sm text-fg-secondary aria-[current=page]:bg-md-secondary-container aria-[current=page]:font-semibold aria-[current=page]:text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring";
export default function ReviewPage({searchParams}:{searchParams:Promise<Record<string,unknown>>}){
 return <Suspense fallback={<main className="mx-auto w-full max-w-3xl px-4 py-6" aria-busy="true"><h1 className="text-xl font-semibold">Review</h1><div className="mt-4 h-16 animate-pulse rounded-xl bg-surface-elevated"/></main>}><ReviewBody searchParams={searchParams}/></Suspense>;
}
async function ReviewBody({searchParams}:{searchParams:Promise<Record<string,unknown>>}){
 const [params,{supabase,user},projects,resume]=await Promise.all([searchParams,currentUser(),currentReaderProjects(),currentProjectResume()]);if(!supabase||!user)redirect("/login?next=%2Freview");
 const query=parseReviewQuery(params);let projectId:number|null=null;let unavailable=false;
 if(!query.project && params.project===undefined)return <main className="mx-auto w-full max-w-3xl px-4 py-6"><h1 className="text-xl font-semibold">Review</h1>{projects.length?<ReviewScopeRedirect projects={projects} resumeSlug={resume?.project.slug??null} resumeHref={resume?.href??null} storageKey={projectResumeCookie(user.id)+":rail"} initialPath="/review" mode={query.mode}/>:<p className="mt-4 text-sm text-fg-secondary">Create or select a project to review its replies.</p>}</main>;
 if(!query.project)unavailable=true;
 if(query.project){if(!projects.some(p=>p.slug===query.project))unavailable=true;else {const {data,error}=await supabase.from("projects").select("id").eq("slug",query.project).maybeSingle();projectId=validReviewId(data?.id);if(error||!projectId)unavailable=true;}}
 const [summaryResponse,pageResponse]=unavailable?[null,null]:await Promise.all([supabase.rpc("personal_review_summary",{p_project:projectId}),supabase.rpc("personal_review_page",{p_mode:query.mode,p_project:projectId,p_before:query.before??null,p_before_id:query.beforeId??null,p_limit:pageSize+1})]);
 const summary=summaryResponse&&!summaryResponse.error?decodeReviewSummary(summaryResponse.data):null;
 const rows=Array.isArray(pageResponse?.data)?pageResponse.data as ReviewRow[]:[];const shown=rows.slice(0,pageSize);
 const labels=new Map<string,string>();
 await Promise.all([...new Set(shown.map(r=>r.project_id))].map(async id=>{const {data}=await supabase.rpc("review_mention_candidates",{p_project:id});if(Array.isArray(data))for(const row of data as MentionTarget[]){if(typeof row.label==="string"&&typeof row.user_id==="string")labels.set(`${id}:${row.user_id}`,row.label);}}));
 const last=shown.at(-1);const failed=!summary||!!pageResponse?.error;
 return <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-6 sm:px-6 sm:py-10">
  <header className="flex flex-wrap items-center justify-between gap-2"><h1 className="inline-flex items-center gap-2 text-xl font-semibold sm:text-2xl"><MessageSquareCheck className="size-5 text-md-primary" aria-hidden="true"/>Review</h1></header>
  <nav aria-label="Review filters" className="flex gap-1 rounded-full bg-md-surface-container p-1">
    <Link className={tabClass} href={reviewHref({mode:"unresolved",project:query.project})} prefetch={false} aria-current={query.mode==="unresolved"?"page":undefined}>Unresolved{summary?` (${summary.unresolved})`:""}</Link>
    <Link className={tabClass} href={reviewHref({mode:"mentions",project:query.project})} prefetch={false} aria-current={query.mode==="mentions"?"page":undefined}>Mentions{summary?` (${summary.mentions})`:""}</Link>
  </nav>
  <p className="text-xs text-fg-secondary">{query.mode==="unresolved"?"Unresolved replies on your commentary in this project.":"Replies in this project that tagged you, including read and resolved replies."}</p>
  {params.notice==="unavailable"&&<p role="status" className="rounded-lg bg-md-surface-container p-3 text-sm">That reply is no longer available in your review queue.</p>}
  {unavailable?<p className="text-sm text-fg-secondary">This project is not available. Choose another project.</p>:failed?<p role="status" className="text-sm text-fg-secondary">Review is temporarily unavailable. Try again shortly.</p>:shown.length===0?<div className="flex items-center gap-2 text-sm text-fg-secondary"><CheckCircle2 className="size-5 text-md-primary" aria-hidden="true"/>{query.mode==="unresolved"?"All caught up.":"No replies have mentioned you yet."}</div>:<ul aria-label="Review items" className="divide-y divide-border-subtle">
    {shown.map(row=><li key={row.reply_id} id={`review-reply-${row.reply_id}`} className="scroll-mt-24"><form action={openReviewReply}>
      <input type="hidden" name="reply" value={row.reply_id}/><input type="hidden" name="mode" value={query.mode}/>{query.project&&<input type="hidden" name="project" value={query.project}/>} {query.before&&<input type="hidden" name="before" value={query.before}/>} {query.beforeId&&<input type="hidden" name="beforeId" value={query.beforeId}/>}
      <button type="submit" className="flex min-h-14 w-full min-w-0 items-start gap-3 rounded-xl px-2 py-3 text-start hover:bg-md-surface-container focus-visible:outline-2 focus-visible:outline-focus-ring">
        <span className="mt-1 grid size-9 shrink-0 place-items-center rounded-full bg-md-secondary-container text-fg-primary"><MessageSquareCheck className="size-4" aria-hidden="true"/></span><span className="grid min-w-0 flex-1 gap-1">
          <span className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">{row.book_title} {row.chapter_number}:{row.verse_number} {!row.read_at&&<span className="size-2 rounded-full bg-md-primary" aria-label="Unread"/>}{row.resolved_at&&<span className="text-xs font-normal text-status-confirm">Resolved</span>}</span>
          <span className="text-xs text-fg-secondary wrap-anywhere">{row.project_title} · {labels.get(`${row.project_id}:${row.reply_author_id}`)??"Project collaborator"}</span>
          <span className="line-clamp-1 text-xs text-fg-secondary">{row.commentary_title}</span><span className="line-clamp-2 text-sm wrap-anywhere">{row.reply_snippet}</span>
        </span><ChevronRight aria-hidden="true" className="mt-2 size-4 shrink-0 text-fg-secondary"/>
      </button>
    </form></li>)}
  </ul>}
  {!failed&&<div className="flex justify-between gap-2">{query.before&&<Link className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm text-md-primary focus-visible:outline-2 focus-visible:outline-focus-ring" href={reviewHref({mode:query.mode,project:query.project})} prefetch={false}>First page</Link>}{rows.length>pageSize&&last&&<Link className="ms-auto inline-flex min-h-11 items-center gap-1 rounded-lg px-3 text-sm text-md-primary focus-visible:outline-2 focus-visible:outline-focus-ring" href={reviewHref({...query,before:last.created_at,beforeId:last.reply_id})} prefetch={false}>Next <ChevronRight aria-hidden="true" className="size-4"/></Link>}</div>}
 </main>;
}
