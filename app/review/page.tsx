import {countFeatureUse} from "@/lib/feature-use-server";
import { AtSign, ChevronRight, Megaphone, MessageCircle, Reply, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { pageFrame } from "@/app/components/page-frame";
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
import { NotificationFilters } from "./notification-filters";
import { AgoTime } from "./ago-time";
import { ReviewStateCard } from "./review-state-card";

export const metadata: Metadata = { title: "Notifications", robots: { index: false, follow: false } };
type Search = Promise<Record<string, unknown>>;
const pageSize = 20;
type Person = { name?: string; avatar?: Avatar };
const pageLink = "inline-flex min-h-11 items-center gap-1 rounded-lg px-3 text-sm text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring";

export default function NotificationsPage({ searchParams }: { searchParams: Search }) {
  return <Suspense fallback={<PageLoading title="Notifications" shape="notifications" />}><Notifications searchParams={searchParams} /></Suspense>;
}

async function Notifications({ searchParams }: { searchParams: Search }) {
  const [params, { supabase, user }, projects, resume, messages] = await Promise.all([searchParams, currentUser(), currentReaderProjects(), currentProjectResume(), readMessageSettings()]);
  if (!supabase || !user) redirect("/login?next=%2Freview");
  await countFeatureUse("review");
  const asked = parseNotificationQuery(params), mine = projects.find(project => project.slug === asked.project);
  // The Project tab stays on the current project; one the person has left falls back to the one in use.
  const current = mine ?? projects.find(project => project.slug === resume?.project.slug) ?? projects[0];
  const query: NotificationQuery = { ...asked, project: current?.slug, scope: current ? asked.scope : "all" }, social = query.tab === "social";

  const id = query.scope === "project" ? validReviewId((await supabase.from("projects").select("id").eq("slug", query.project!).maybeSingle()).data?.id) : null;
  let page: NotificationPage | null = null;
  if (query.scope === "all" || id) {
    const { data, error } = await supabase.rpc("my_notifications", {
      p_project: null, p_only: id ?? query.only ?? null, p_attention: query.attention, p_unread: !!query.unread,
      p_type: query.type ?? query.tab, p_author: query.person ?? null, p_before: query.before ?? null, p_before_key: query.beforeKey ?? null, p_limit: pageSize, ...(query.resolved ? { p_resolved: true } : {}),
    });
    page = error ? null : decodeNotifications(data);
  }
  const items = page?.items.slice(0, pageSize) ?? [], last = items.at(-1);

  const people = new Map<string, Person>(), now = new Date().getTime();
  await Promise.all([...new Set([...items.filter(item => item.authorId).map(item => item.projectId), ...page?.people.map(person => person.projectId) ?? []])].filter((id): id is number => id !== null).map(async id => {
    const [names, looks] = await Promise.all([supabase.rpc("studio_member_names", { p_project: id }), supabase.rpc("studio_member_looks", { p_project: id })]);
    const name = memberNames(names.error ? null : names.data), avatar = memberAvatars(looks.error ? null : looks.data);
    for (const person of new Set([...name.keys(), ...avatar.keys()])) people.set(`${id}:${person}`, { name: name.get(person), avatar: avatar.get(person) });
  }));
  const badges = new Map(projects.map(project => [project.slug, project.badge]));

  const first: NotificationQuery = { ...query, before: undefined, beforeKey: undefined };
  const authors = (page?.people ?? []).flatMap(({ id, projectId, publicName }) => { const name = people.get(`${projectId}:${id}`)?.name ?? publicName; return name ? [{ value: id, label: name }] : []; }).sort((a, b) => a.label.localeCompare(b.label));
  const narrow = query.unread || query.type || query.person || query.only || query.attention || query.resolved;
  const tabs = [{ tab: "project", label: "Project" }, { tab: "social", label: "Social" }] as const;
  return <main className={pageFrame()}>
    <PageHeader title="Notifications" actions={messages && <MessagesLink unread={messages.unread} />} />
    <nav aria-label="Notification type" className={`${segmentTrackClass} flex`}>
      {tabs.map(({ tab, label }) => <PendingRouteLink key={tab} className={`${segmentClass} flex-1`} href={notificationsHref({ project: query.project, tab, scope: tab === "social" ? "all" : "project", attention: false })} prefetch={false} aria-current={query.tab === tab ? "page" : undefined}>
        {label}{!!page?.waiting[tab] && ` (${page.waiting[tab]})`}
      </PendingRouteLink>)}
    </nav>
    <NotificationFilters key={query.tab} query={first} statusAvailable={page?.statusAvailable === true} resolvedFilter={page?.resolvedFilter === true} people={authors} projects={(page?.projects ?? []).map(project => ({ value: String(project.id), label: project.title }))} />
    {query.scope === "project" && !!page?.elsewhere && <Link className={`${pageLink} -mt-2 -ms-3 justify-self-start text-fg-secondary`} href={notificationsHref({ ...first, scope: "all" })} prefetch={false}>{page.elsewhere} more in other projects <ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180" /></Link>}
    {params.notice === "unavailable" && <StatusNotice tone="warning">That notification is no longer available.</StatusNotice>}
    {!page ? <StatusNotice tone="error" retry>Notifications could not be loaded.</StatusNotice>
      : !items.length ? <ReviewStateCard caughtUp>{narrow ? "Nothing matches these filters." : social ? "No updates yet." : "No notifications yet."}</ReviewStateCard>
      : <ul aria-label="Notifications" className="divide-y divide-border-subtle">{items.map(item => <Row key={item.key} item={item} query={query} now={now} person={people.get(`${item.projectId}:${item.authorId}`)} badge={item.projectSlug ? badges.get(item.projectSlug) : undefined} />)}</ul>}
    {page && (query.before || page.items.length > pageSize) && <nav aria-label="Notification pages" className="flex justify-between gap-2">
      {query.before && <Link className={pageLink} href={notificationsHref(first)} prefetch={false}>Newest</Link>}
      {page.items.length > pageSize && last && <Link className={`${pageLink} ms-auto`} href={notificationsHref({ ...first, before: last.createdAt, beforeKey: last.key })} prefetch={false}>Older <ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180" /></Link>}
    </nav>}
  </main>;
}

function Row({ item, query, now, person, badge }: { item: NotificationItem; query: NotificationQuery; now: number; person?: Person; badge?: ProjectBadgeStyle }) {
  const reply = item.kind === "commentary" || item.kind === "article", status = item.kind === "status";
  const what = status ? `${item.title} posted a status update` : item.kind === "update" ? "Project update" : item.kind === "comment" ? "New comment" : `${person?.name ?? "A collaborator"} ${item.toMe ? "replied to you" : item.mentioned ? "mentioned you" : "replied"}`;
  const place = item.kind === "article" ? `Article: ${item.title}` : item.place;
  const Icon = status ? UserRound : item.kind === "update" ? Megaphone : item.kind === "comment" ? MessageCircle : item.mentioned && !item.toMe ? AtSign : Reply;
  return <li id={notificationAnchor(item.key)} data-notification={item.kind} className="scroll-mt-24"><form action={openNotification}>
    <input type="hidden" name="key" value={item.key} />
    {[...new URL(notificationsHref(query), "https://drashx.com").searchParams].map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
    <PendingSubmitButton preserveContent pendingLabel="Opening…" className="flex min-h-14 w-full min-w-0 items-start gap-3 rounded-xl px-2 py-3 text-start hover:bg-md-surface-container focus-visible:outline-2 focus-visible:outline-focus-ring">
      {reply && query.scope === "all" && <span data-notification-project className="grid h-9 shrink-0 place-items-center"><ProjectBadge slug={item.projectSlug ?? item.projectTitle} name={item.projectTitle} badge={badge} /></span>}
      {reply || status ? <span className="relative shrink-0"><ProfileAvatar style={status ? item.statusAvatar : person?.avatar} fallback={status ? [...item.title][0] : person?.name && [...person.name][0]} className="size-9" />
        <span data-notification-type className="absolute -bottom-1 -end-1 grid size-5 place-items-center rounded-full border-2 border-canvas bg-md-surface-high text-fg-primary"><Icon className="size-3" aria-hidden="true" /></span></span>
        : <span data-notification-project className="relative grid size-9 shrink-0 place-items-center"><ProjectBadge slug={item.projectSlug ?? item.projectTitle} name={item.projectTitle} badge={badge} />
          <span data-notification-type className="absolute -bottom-1 -end-1 grid size-5 place-items-center rounded-full border-2 border-canvas bg-md-surface-high text-fg-primary"><Icon className="size-3" aria-hidden="true" /></span></span>}
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="flex items-baseline justify-between gap-3"><span className="min-w-0 text-sm font-semibold wrap-anywhere"><bdi>{what}</bdi>{item.resolved && <span className="text-xs font-normal text-fg-secondary"> · Resolved</span>}</span>
          <span className="shrink-0 text-xs text-fg-secondary"><AgoTime iso={item.createdAt} now={now} /></span></span>
        <span className="flex items-start justify-between gap-3"><span dir="auto" className="line-clamp-2 min-w-0 text-sm wrap-anywhere">{reply || status ? item.snippet : item.title}</span>
          {item.unread && <span role="img" className="mt-1.5 size-2 shrink-0 rounded-full bg-inverted" aria-label="Unread" />}</span>
        {!status && (place || query.scope === "all") && <span className="flex min-w-0 gap-1 text-xs text-fg-secondary">
          {place && <bdi className="min-w-12 truncate">{place}</bdi>}{place && query.scope === "all" && <span aria-hidden="true">·</span>}
          {query.scope === "all" && <bdi className={place ? "max-w-1/2 shrink-0 truncate" : "truncate"}>{item.projectTitle}</bdi>}</span>}
      </span>
    </PendingSubmitButton>
  </form></li>;
}
