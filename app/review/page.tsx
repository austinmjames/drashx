import { AtSign, ChevronRight, Megaphone, MessageCircle, Reply } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/app/components/page-header";
import { PageLoading } from "@/app/components/page-loading";
import { PendingRouteLink } from "@/app/components/pending-route-link";
import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { segmentClass, segmentTrackClass } from "@/app/components/segment-class";
import { ProfileAvatar } from "@/app/components/profile-avatar";
import { ProjectBadge } from "@/app/components/project-badge";
import { StatusNotice } from "@/app/components/status-notice";
import { MessagesLink } from "@/app/messages/messages-link";
import type { Avatar } from "@/lib/avatar";
import { memberAvatars, memberNames } from "@/lib/collaboration-identity";
import { readMessageSettings } from "@/lib/direct-messages-server";
import { decodeNotifications, notificationAnchor, notificationsHref, parseNotificationQuery, type NotificationItem, type NotificationPage, type NotificationQuery } from "@/lib/notifications";
import { validReviewId } from "@/lib/personal-review";
import type { ProjectBadgeStyle } from "@/lib/project-badge";
import { currentProjectResume } from "@/lib/project-resume";
import { currentReaderProjects } from "@/lib/reader-projects";
import { currentUser } from "@/lib/supabase/server";
import { openNotification } from "./actions";
import { AttentionSwitch } from "./attention-switch";
import { AgoTime } from "./ago-time";
import { ReviewStateCard } from "./review-state-card";

export const metadata: Metadata = { title: "Notifications", robots: { index: false, follow: false } };
type Search = Promise<Record<string, unknown>>;
const pageSize = 20;
type Person = { name?: string; avatar?: Avatar };
const pageLink = "inline-flex min-h-11 items-center gap-1 rounded-lg px-3 text-sm text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring";

export default function NotificationsPage({ searchParams }: { searchParams: Search }) {
  return <Suspense fallback={<PageLoading title="Notifications" shape="list" />}><Notifications searchParams={searchParams} /></Suspense>;
}

async function Notifications({ searchParams }: { searchParams: Search }) {
  const [params, { supabase, user }, projects, resume, messages] = await Promise.all([searchParams, currentUser(), currentReaderProjects(), currentProjectResume(), readMessageSettings()]);
  if (!supabase || !user) redirect("/login?next=%2Freview");
  const asked = parseNotificationQuery(params), mine = projects.find(project => project.slug === asked.project);
  const current = mine ?? projects.find(project => project.slug === resume?.project.slug) ?? projects[0];
  // A project the person has left never narrows the list to nothing.
  const query: NotificationQuery = { ...asked, project: current?.slug, scope: mine ? asked.scope : "all" };

  let projectId: number | null = null;
  if (query.scope === "project") projectId = validReviewId((await supabase.from("projects").select("id").eq("slug", query.project!).maybeSingle()).data?.id);
  const read = async (project: number | null): Promise<NotificationPage | null> => {
    const { data, error } = await supabase.rpc("my_notifications", { p_project: project, p_attention: query.attention, p_before: query.before ?? null, p_before_key: query.beforeKey ?? null, p_limit: pageSize });
    return error ? null : decodeNotifications(data);
  };
  const page = query.scope === "project" && !projectId ? null : await read(projectId);
  const items = page?.items.slice(0, pageSize) ?? [], last = items.at(-1);

  const people = new Map<string, Person>(), now = new Date().getTime();
  await Promise.all([...new Set(items.filter(item => item.authorId).map(item => item.projectId))].map(async id => {
    const [names, looks] = await Promise.all([supabase.rpc("studio_member_names", { p_project: id }), supabase.rpc("studio_member_looks", { p_project: id })]);
    const name = memberNames(names.error ? null : names.data), avatar = memberAvatars(looks.error ? null : looks.data);
    for (const person of new Set([...name.keys(), ...avatar.keys()])) people.set(`${id}:${person}`, { name: name.get(person), avatar: avatar.get(person) });
  }));
  const badges = new Map(projects.map(project => [project.slug, project.badge]));

  const first: NotificationQuery = { project: query.project, scope: query.scope, attention: query.attention };
  const scopes = [{ scope: "project", label: "This project" }, { scope: "all", label: "All projects" }] as const;
  return <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-3 px-4 py-4 sm:px-6 sm:py-6">
    <PageHeader title="Notifications" actions={messages && <MessagesLink unread={messages.unread} />} />
    {current && <nav aria-label="Notification projects" className={`${segmentTrackClass} flex`}>
      {scopes.map(({ scope, label }) => <PendingRouteLink key={scope} className={`${segmentClass} flex-1`} href={notificationsHref({ ...first, scope })} prefetch={false} aria-current={query.scope === scope ? "page" : undefined}>
        {label}{query.scope === scope && !!page?.waiting && ` (${page.waiting})`}
      </PendingRouteLink>)}
    </nav>}
    <AttentionSwitch checked={query.attention} onHref={notificationsHref({ ...first, attention: true })} offHref={notificationsHref({ ...first, attention: false })} />
    {params.notice === "unavailable" && <StatusNotice tone="warning">That notification is no longer available.</StatusNotice>}
    {!page ? <StatusNotice tone="error" retry>Notifications could not be loaded.</StatusNotice>
      : !items.length ? <ReviewStateCard caughtUp>{query.attention ? "Nothing needs your attention." : "No notifications yet."}</ReviewStateCard>
      : <ul aria-label="Notifications" className="divide-y divide-border-subtle">{items.map(item => <Row key={item.key} item={item} query={query} now={now} person={people.get(`${item.projectId}:${item.authorId}`)} badge={item.projectSlug ? badges.get(item.projectSlug) : undefined} />)}</ul>}
    {page && (query.before || page.items.length > pageSize) && <nav aria-label="Notification pages" className="flex justify-between gap-2">
      {query.before && <Link className={pageLink} href={notificationsHref(first)} prefetch={false}>Newest</Link>}
      {page.items.length > pageSize && last && <Link className={`${pageLink} ms-auto`} href={notificationsHref({ ...first, before: last.createdAt, beforeKey: last.key })} prefetch={false}>Older <ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180" /></Link>}
    </nav>}
  </main>;
}

function Row({ item, query, now, person, badge }: { item: NotificationItem; query: NotificationQuery; now: number; person?: Person; badge?: ProjectBadgeStyle }) {
  const reply = item.kind === "commentary" || item.kind === "article";
  const what = item.kind === "update" ? "Project update" : item.kind === "comment" ? "New comment" : `${person?.name ?? "A collaborator"} ${item.toMe ? "replied to you" : item.mentioned ? "mentioned you" : "replied"}`;
  const Icon = item.kind === "update" ? Megaphone : item.kind === "comment" ? MessageCircle : item.mentioned && !item.toMe ? AtSign : Reply;
  return <li id={notificationAnchor(item.key)} data-notification={item.kind} className="scroll-mt-24"><form action={openNotification}>
    <input type="hidden" name="key" value={item.key} />
    {query.project && <input type="hidden" name="project" value={query.project} />}
    <input type="hidden" name="scope" value={query.scope} />
    {query.attention && <input type="hidden" name="attention" value="1" />}
    {query.before && query.beforeKey && <><input type="hidden" name="before" value={query.before} /><input type="hidden" name="beforeKey" value={query.beforeKey} /></>}
    <PendingSubmitButton preserveContent pendingLabel="Opening…" className="flex min-h-14 w-full min-w-0 items-start gap-3 rounded-xl px-2 py-3 text-start hover:bg-md-surface-container focus-visible:outline-2 focus-visible:outline-focus-ring">
      {query.scope === "all" && <span data-notification-project className="grid h-9 shrink-0 place-items-center"><ProjectBadge slug={item.projectSlug ?? item.projectTitle} name={item.projectTitle} badge={badge} /></span>}
      {reply ? <span className="relative shrink-0"><ProfileAvatar style={person?.avatar} fallback={person?.name && [...person.name][0]} className="size-9" />
        <span data-notification-type className="absolute -bottom-1 -end-1 grid size-5 place-items-center rounded-full border-2 border-canvas bg-md-surface-high text-fg-primary"><Icon className="size-3" aria-hidden="true" /></span></span>
        : <span data-notification-type className="grid size-9 shrink-0 place-items-center rounded-full bg-md-surface-high text-fg-secondary"><Icon className="size-4" aria-hidden="true" /></span>}
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="text-sm font-semibold wrap-anywhere"><bdi>{what}</bdi>{item.resolved && <span className="text-xs font-normal text-fg-secondary"> · Resolved</span>}</span>
        <span dir="auto" className="line-clamp-2 text-sm wrap-anywhere">{reply ? item.snippet : item.title}</span>
        {(reply || query.scope === "all") && <span className="truncate text-xs text-fg-secondary">{reply && <bdi>{item.place ?? item.title}</bdi>}{reply && query.scope === "all" && " · "}{query.scope === "all" && <bdi>{item.projectTitle}</bdi>}</span>}
      </span>
      <span className="grid shrink-0 justify-items-end gap-2 pt-0.5 text-xs text-fg-secondary"><AgoTime iso={item.createdAt} now={now} />
        {item.unread && !item.resolved && <span role="img" className="size-2 rounded-full bg-inverted" aria-label="Unread" />}</span>
    </PendingSubmitButton>
  </form></li>;
}
