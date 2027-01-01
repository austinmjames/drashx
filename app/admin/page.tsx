import { pageFrame } from "@/app/components/page-frame";
import { segmentClass, segmentTrackClass } from "@/app/components/segment-class";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/app/components/page-header";
import { PageLoading } from "@/app/components/page-loading";
import { StatusNotice } from "@/app/components/status-notice";
import { LocalTime } from "@/app/messages/local-time";
import type { MessagePerson } from "@/lib/direct-messages";
import { decodeMessageReports, decodeVipAccounts, REPORT_PAGE } from "@/lib/site-admin";
import { readAdminAccess } from "@/lib/site-admin-server";
import { currentUser } from "@/lib/supabase/server";
import { VipAccounts } from "./vip-accounts";
import { ReportStateButton } from "./report-actions";
import { adminRange,adminCohort,decodeCohortOverview } from "@/lib/admin-overview";
import { AdminOverviewPanel } from "./overview";
import { decodeInternalAccounts } from "@/lib/admin-internal-accounts";
import {decodeWaitlistReport} from "@/lib/pro-waitlist";
import {ProWaitlistSummary} from "./pro-waitlist-summary";
import {feedbackEnabled} from "@/lib/feedback-server";
import {decodeAdminFeedback,FEEDBACK_ADMIN_PAGE,feedbackSurfaces} from "@/lib/voluntary-feedback";
import {FeedbackPanel} from "./feedback-panel";
import type {FeedbackFilter} from "./feedback-filters";
import { readFeatureAnalytics } from "@/lib/admin-analytics-server";

export const metadata: Metadata = { title: "Admin · DrashX", robots: { index: false, follow: false } };
type Props = { searchParams: Promise<{ tab?:string; show?: string; before?: string; from?:string; to?:string; period?:string; cohort?:string; surface?:string }> };
const link = `${segmentClass} px-3 sm:px-5`;

function Person({ person }: { person: MessagePerson }) {
  return <span className="min-w-0 wrap-anywhere text-fg-primary">{person.name && <bdi>{person.name} </bdi>}{person.handle ? `@${person.handle}` : !person.name && "Unknown account"}</span>;
}
async function Content({ searchParams }: Props) {
  const [query, { supabase, user }] = await Promise.all([searchParams, currentUser()]);
  if (!supabase || !user) redirect("/login?next=/admin");
  const access = await readAdminAccess();
  if (!access) notFound();
  const vip=query.tab==="vip"||query.show==="vip";
  const feedbackTab=feedbackEnabled()&&query.tab==="feedback";
  const reportsTab=!vip&&!feedbackTab&&(query.tab==="reports"||query.show==="closed"||query.show==="open"||query.before!==undefined);
  const tabs=<nav aria-label="Admin sections" className={`${segmentTrackClass} w-fit max-w-full`}><div className="flex overflow-x-auto [scrollbar-width:none] *:shrink-0">
    <Link prefetch={false} href="/admin" aria-current={!reportsTab&&!vip&&!feedbackTab?"page":undefined} className={link}>Overview</Link>
    <Link prefetch={false} href="/admin?tab=reports" aria-current={reportsTab?"page":undefined} className={link}>Message reports{access.openReports>0&&` · ${access.openReports}`}</Link>
    <Link prefetch={false} href="/admin?show=vip" aria-current={vip?"page":undefined} className={link}>VIP</Link>
    {feedbackEnabled()&&<Link prefetch={false} href="/admin?tab=feedback" aria-current={feedbackTab?"page":undefined} className={link}>Feedback</Link>}
  </div></nav>;
  if(vip){
    const result=await supabase.rpc("admin_vip_accounts"),people=result.error?null:decodeVipAccounts(result.data);
    return <main className={pageFrame()}><PageHeader title="Admin" back={{href:"/settings",label:"Back to Settings"}}/>{tabs}<h2 className="sr-only">VIP accounts</h2>{people?<VipAccounts people={people}/>:<StatusNotice tone="error" retry>VIP accounts could not be loaded.</StatusNotice>}</main>;
  }
  if(feedbackTab){
    const range=adminRange({period:query.period}),filter:FeedbackFilter={period:String(range.preset??30) as FeedbackFilter["period"],cohort:query.cohort==="external"||query.cohort==="internal"?query.cohort:"all",surface:feedbackSurfaces.find(one=>one===query.surface)??""};
    const before=typeof query.before==="string"&&/^[1-9]\d{0,14}$/.test(query.before)?Number(query.before):null;
    const {data,error}=await supabase.rpc("admin_feedback",{p_from:range.from,p_to:range.to,p_cohort:filter.cohort,p_before:before,p_limit:FEEDBACK_ADMIN_PAGE,p_surface:filter.surface||null});
    return <main className={pageFrame()}><PageHeader title="Admin" back={{href:"/settings",label:"Back to Settings"}}/>{tabs}<FeedbackPanel rows={error?null:decodeAdminFeedback(data)} filter={filter}/></main>;
  }
  if(!reportsTab){
    const range=adminRange(query);
    const excludeInternal=adminCohort(query);
    const [result,internal,waitlist]=await Promise.all([supabase.rpc("admin_site_overview_cohort",{p_from:range.from,p_to:range.to,p_exclude_internal:excludeInternal}),supabase.rpc("admin_internal_account_handles"),supabase.rpc("admin_pro_waitlist_summary")]);
    const overview=result.error?null:decodeCohortOverview(result.data,range.from,range.to,excludeInternal);
    const accounts=internal.error?null:decodeInternalAccounts(internal.data);
    // The provider cannot reliably exclude the privately flagged cohort. Never label its data external-only.
    const analytics=overview&&!excludeInternal?await readFeatureAnalytics(range.from,range.to):{status:"unconfigured" as const};
    return <main className={pageFrame("wide")}><PageHeader title="Admin" back={{href:"/settings",label:"Back to Settings"}}/>{tabs}<ProWaitlistSummary report={waitlist.error?null:decodeWaitlistReport(waitlist.data)}/><AdminOverviewPanel range={range} data={overview} analytics={analytics} excludeInternal={excludeInternal} accounts={accounts}/></main>;
  }
  const {show,before:rawBefore}=query;
  const closed = show === "closed", before = typeof rawBefore === "string" && /^[1-9]\d{0,14}$/.test(rawBefore) ? Number(rawBefore) : null;
  const { data, error } = await supabase.rpc("admin_message_reports", { p_closed: closed, p_before: before });
  const rows = error ? null : decodeMessageReports(data), reports = rows?.slice(0, REPORT_PAGE);
  return <main className={pageFrame()}>
    <PageHeader title="Admin" back={{ href: "/settings", label: "Back to Settings" }} />
    {tabs}
    <h2 id="message-reports-heading" tabIndex={-1} className="text-base font-semibold">Message reports</h2>
    <nav aria-label="Message reports" className={`${segmentTrackClass} flex w-fit`}>
      <Link prefetch={false} href="/admin?tab=reports" aria-current={closed ? undefined : "page"} className={link}>Open{access.openReports > 0 && ` · ${access.openReports}`}</Link>
      <Link prefetch={false} href="/admin?tab=reports&show=closed" aria-current={closed ? "page" : undefined} className={link}>Closed</Link>
    </nav>
    {!reports ? <StatusNotice tone="error" retry>Reports could not be loaded.</StatusNotice>
      : reports.length === 0 ? <p className="py-8 text-center text-sm text-fg-secondary">{closed ? "No closed reports." : "No open reports."}</p>
      : <ul className="grid min-w-0 gap-3">{reports.map(report => <li key={report.id} className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-4">
        <p className="flex flex-wrap items-center justify-between gap-2 text-sm"><span className="font-semibold">{report.reason}</span><span className="text-xs text-fg-secondary"><LocalTime value={report.at} /></span></p>
        <blockquote dir="auto" className="min-w-0 text-base whitespace-pre-wrap wrap-anywhere">{report.body}</blockquote>
        <dl className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm text-fg-secondary">
          <dt>Sent by</dt><dd className="min-w-0"><Person person={report.sender} />{report.senderReports > 1 && ` · ${report.senderReports} reports`}</dd>
          <dt>Reported by</dt><dd className="min-w-0"><Person person={report.reporter} /></dd>
        </dl>
        <div className="grid justify-items-end gap-2"><ReportStateButton report={report.id} closed={report.closedAt !== null} /></div>
      </li>)}</ul>}
    {reports && rows && rows.length > REPORT_PAGE && <Link prefetch={false} href={`/admin?tab=reports&${closed ? "show=closed&" : ""}before=${reports.at(-1)!.id}`} className={`${link} mx-auto`}>Older reports</Link>}
  </main>;
}
export default function Page(props: Props) {
  return <Suspense fallback={<PageLoading title="Admin" back shape="list" />}><Content {...props} /></Suspense>;
}
