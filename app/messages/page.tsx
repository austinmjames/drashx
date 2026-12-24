import type { Metadata } from "next";
import Link from "next/link";
import { BellOff } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/app/components/page-header";
import { PageLoading } from "@/app/components/page-loading";
import { ProfileAvatar } from "@/app/components/profile-avatar";
import { StatusNotice } from "@/app/components/status-notice";
import { currentUser } from "@/lib/supabase/server";
import { decodeConversations, personLabel, type ConversationRow } from "@/lib/direct-messages";
import { readMessageSettings } from "@/lib/direct-messages-server";
import { AudiencePicker } from "./audience-picker";
import { MessageRefresh } from "./message-refresh";

export const metadata: Metadata = { title: "Messages · DrashX", robots: { index: false, follow: false } };
const day = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

function Rows({ rows, label }: { rows: ConversationRow[]; label: string }) {
  return <ul aria-label={label} className="divide-y divide-border-subtle">{rows.map(row => <li key={row.id}>
    <Link prefetch={false} href={`/messages/${row.id}`} className="flex min-h-14 min-w-0 items-center gap-3 rounded-xl px-2 py-3 hover:bg-md-surface-container focus-visible:outline-2 focus-visible:outline-focus-ring">
      <ProfileAvatar style={row.avatar} className="size-10" />
      <span className="grid min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-2 text-sm font-semibold"><bdi className="truncate">{personLabel(row)}</bdi>{row.muted && <BellOff className="size-4 shrink-0 text-fg-secondary" aria-label="Muted" />}</span>
        <span dir="auto" className={`truncate text-sm ${row.unread ? "font-medium text-fg-primary" : "text-fg-secondary"}`}>{row.mine && "You: "}{row.preview}</span>
      </span>
      <span className="grid shrink-0 justify-items-end gap-1 text-xs text-fg-secondary"><time dateTime={row.at}>{day.format(new Date(row.at))}</time>{row.unread ? <span className="size-2 rounded-full bg-md-primary" role="img" aria-label="Unread" /> : row.sent ? <span>Sent</span> : null}</span>
    </Link></li>)}</ul>;
}
async function Content() {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) redirect("/login?next=/messages");
  const settings = await readMessageSettings();
  if (!settings) notFound();
  const [requests, conversations] = (await Promise.all([true, false].map(value => supabase.rpc("my_conversations", { p_requests: value })))).map(result => result.error ? null : decodeConversations(result.data));
  return <main className="mx-auto grid w-full max-w-3xl min-w-0 flex-1 content-start gap-4 px-4 py-4 sm:px-6 sm:py-6">
    <PageHeader title="Messages" back={{ href: "/review", label: "Back to Review" }} />
    <AudiencePicker initial={settings.audience} />
    {!requests || !conversations ? <StatusNotice tone="error">Messages could not be loaded. Try refreshing.</StatusNotice> : <>
      {requests.length > 0 && <section aria-labelledby="requests" className="grid gap-1"><h2 id="requests" className="text-base font-semibold">Requests</h2><Rows rows={requests} label="Message requests" /></section>}
      {conversations.length > 0 ? <Rows rows={conversations} label="Conversations" /> : requests.length === 0 && <p className="py-8 text-center text-sm text-fg-secondary">No messages yet. Open someone’s profile to write to them.</p>}
    </>}
    <MessageRefresh />
  </main>;
}
export default function Page() {
  return <Suspense fallback={<PageLoading title="Messages" shape="list" />}><Content /></Suspense>;
}
