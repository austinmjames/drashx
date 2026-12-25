import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/app/components/page-header";
import { PageLoading } from "@/app/components/page-loading";
import { currentUser } from "@/lib/supabase/server";
import { messageEntryHref } from "@/lib/direct-messages";
import { readMessageSettings } from "@/lib/direct-messages-server";
import { usernameShape } from "@/lib/username-status";
import { AudiencePicker } from "../audience-picker";
import { MessageComposer } from "../composer";

export const metadata: Metadata = { title: "New message · DrashX", robots: { index: false, follow: false } };

async function Content({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  const [{ to }, { supabase, user }] = await Promise.all([searchParams, currentUser()]);
  if (typeof to !== "string" || !usernameShape.test(to)) redirect("/messages");
  if (!supabase || !user) redirect("/login?next=" + encodeURIComponent("/messages/new?to=" + to));
  const [settings, entry] = await Promise.all([readMessageSettings(), supabase.rpc("message_entry", { p_handle: to })]);
  if (!settings) notFound();
  const href = entry.error ? null : messageEntryHref(entry.data, to);
  if (href && !href.startsWith("/messages/new")) redirect(href);
  return <main className="mx-auto grid w-full max-w-3xl min-w-0 flex-1 content-start gap-4 px-4 py-4 sm:px-6 sm:py-6">
    <PageHeader title={`Message @${to}`} back={{ href: "/messages", label: "Back to Messages" }} />
    {!href ? <p className="text-sm text-fg-secondary">This person can’t be messaged right now.</p> : <>
      {settings.audience === "off" && <><p className="text-sm">Choose who can message you first, so @{to} can reply.</p><AudiencePicker initial={settings.audience} /></>}
      <p className="text-sm text-fg-secondary">They choose whether to accept. You can send one message until then.</p>
      <MessageComposer handle={to} disabled={settings.audience === "off"} />
    </>}
  </main>;
}
export default function Page(props: { searchParams: Promise<{ to?: string }> }) {
  return <Suspense fallback={<PageLoading title="New message" shape="list" />}><Content {...props} /></Suspense>;
}
