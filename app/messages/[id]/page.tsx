import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { IdentityCardTrigger } from "@/app/components/identity-card-provider";
import { PageHeader } from "@/app/components/page-header";
import { PageLoading } from "@/app/components/page-loading";
import { StatusNotice } from "@/app/components/status-notice";
import { currentUser } from "@/lib/supabase/server";
import { conversationId, decodeConversation, MESSAGE_PAGE, personLabel } from "@/lib/direct-messages";
import { MessageComposer } from "../composer";
import { LocalTime } from "../local-time";
import { MessageRefresh } from "../message-refresh";
import { ConversationActions, ReportMessage, RequestAnswer } from "./conversation-actions";

export const metadata: Metadata = { title: "Conversation · DrashX", robots: { index: false, follow: false } };
type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ before?: string }> };

async function Content({ params, searchParams }: Props) {
  const [{ id: raw }, { before: rawBefore }, { supabase, user }] = await Promise.all([params, searchParams, currentUser()]);
  const id = conversationId(raw), before = typeof rawBefore === "string" && /^[1-9]\d{0,15}$/.test(rawBefore) ? Number(rawBefore) : null;
  if (!id) notFound();
  if (!supabase || !user) redirect("/login?next=/messages/" + id);
  const { data, error } = await supabase.rpc("read_conversation", { p_conversation: id, p_before: before });
  if (!error && data === null) notFound();
  const talk = error ? null : decodeConversation(data);
  if (!talk) return <main className="mx-auto w-full max-w-3xl px-4 py-4 sm:px-6 sm:py-6"><PageHeader title="Conversation" back={{ href: "/messages", label: "Back to Messages" }} /><StatusNotice tone="error">This conversation could not be loaded. Try refreshing.</StatusNotice></main>;
  const messages = talk.messages.slice(-MESSAGE_PAGE), older = talk.messages.length > MESSAGE_PAGE, label = personLabel(talk), incoming = messages.filter(m => !m.mine).at(-1);
  return <main className="mx-auto grid w-full max-w-3xl min-w-0 flex-1 content-start gap-3 px-4 py-4 sm:px-6 sm:py-6">
    <PageHeader back={{ href: "/messages", label: "Back to Messages" }} title={<IdentityCardTrigger username={talk.handle}><bdi>{label}</bdi></IdentityCardTrigger>} actions={<ConversationActions id={id} label={label} muted={talk.muted} />} />
    {older && <Link prefetch={false} href={`/messages/${id}?before=${messages[0].id}`} className="mx-auto inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium text-md-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">Older messages</Link>}
    <ol aria-label={`Messages with ${label}`} className="grid min-w-0 gap-2">{messages.map(m => <li key={m.id} className={`grid min-w-0 max-w-[85%] ${m.mine ? "justify-self-end justify-items-end" : "justify-self-start justify-items-start"}`}>
      <p dir="auto" className={`max-w-full rounded-2xl px-4 py-2 text-base whitespace-pre-wrap wrap-anywhere ${m.mine ? "bg-md-secondary-container text-fg-primary" : "bg-md-surface-container text-fg-primary"}`}><span className="sr-only">{m.mine ? "You: " : `${label}: `}</span>{m.body}</p>
      <span className="flex min-h-6 items-center text-xs text-fg-secondary"><LocalTime value={m.at} />{!m.mine && <ReportMessage message={m.id} />}</span>
    </li>)}</ol>
    {before ? <Link prefetch={false} href={`/messages/${id}`} className="mx-auto inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium text-md-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">Latest messages</Link>
      : talk.state === "request" ? <RequestAnswer id={id} />
      : talk.canSend ? <MessageComposer conversation={id} />
      : <p className="py-2 text-center text-sm text-fg-secondary">{talk.state === "sent" ? "Request sent. You can write more if they accept." : talk.state === "declined" ? "You declined this request." : "You can’t send messages in this conversation right now."}</p>}
    {!before && <MessageRefresh conversation={id} latest={incoming?.id} />}
  </main>;
}
export default function Page(props: Props) {
  return <Suspense fallback={<PageLoading title="Conversation" shape="list" />}><Content {...props} /></Suspense>;
}
