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
import { ReportStateButton } from "./report-actions";
import { VipAccounts } from "./vip-accounts";

export const metadata: Metadata = { title: "Admin · DrashX", robots: { index: false, follow: false } };
type Props = { searchParams: Promise<{ show?: string; before?: string }> };
const link = `${segmentClass} px-3 sm:px-5`;

function Person({ person }: { person: MessagePerson }) {
  return <span className="min-w-0 wrap-anywhere text-fg-primary">{person.name && <bdi>{person.name} </bdi>}{person.handle ? `@${person.handle}` : !person.name && "Unknown account"}</span>;
}
async function Content({ searchParams }: Props) {
  const [{ show, before: rawBefore }, { supabase, user }] = await Promise.all([searchParams, currentUser()]);
  if (!supabase || !user) redirect("/login?next=/admin");
  const access = await readAdminAccess();
  if (!access) notFound();
  const vip = show === "vip", tabs = <nav aria-label="Admin sections" className={`${segmentTrackClass} flex w-fit max-w-full`}>
    <Link prefetch={false} href="/admin" aria-current={vip || show === "closed" ? undefined : "page"} className={link}>Reports{access.openReports > 0 && ` · ${access.openReports}`}</Link>
    <Link prefetch={false} href="/admin?show=closed" aria-current={show === "closed" ? "page" : undefined} className={link}>Closed</Link>
    <Link prefetch={false} href="/admin?show=vip" aria-current={vip ? "page" : undefined} className={link}>VIP</Link>
  </nav>;
  if (vip) {
    const result = await supabase.rpc("admin_vip_accounts"), people = result.error ? null : decodeVipAccounts(result.data);
    return <main className={pageFrame()}>
      <PageHeader title="Admin" back={{ href: "/settings", label: "Back to Settings" }} />
      {tabs}
      <h2 className="sr-only">VIP accounts</h2>
      {people ? <VipAccounts people={people} /> : <StatusNotice tone="error" retry>VIP accounts could not be loaded.</StatusNotice>}
    </main>;
  }
  const closed = show === "closed", before = typeof rawBefore === "string" && /^[1-9]\d{0,14}$/.test(rawBefore) ? Number(rawBefore) : null;
  const { data, error } = await supabase.rpc("admin_message_reports", { p_closed: closed, p_before: before });
  const rows = error ? null : decodeMessageReports(data), reports = rows?.slice(0, REPORT_PAGE);
  return <main className={pageFrame()}>
    <PageHeader title="Admin" back={{ href: "/settings", label: "Back to Settings" }} />
    {tabs}
    <h2 className="sr-only">Message reports</h2>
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
    {reports && rows && rows.length > REPORT_PAGE && <Link prefetch={false} href={`/admin?${closed ? "show=closed&" : ""}before=${reports.at(-1)!.id}`} className={`${link} mx-auto`}>Older reports</Link>}
  </main>;
}
export default function Page(props: Props) {
  return <Suspense fallback={<PageLoading title="Admin" back shape="list" />}><Content {...props} /></Suspense>;
}
