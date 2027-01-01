import { discussionUuid } from "./project-announcement-discussion";
import { parseAvatar, type Avatar } from "./avatar";

/** One row of the notifications list (#700). Replies carry a place to go; updates carry an announcement. */
export type NotificationItem = {
  key: string; kind: "commentary" | "article" | "update" | "comment" | "status"; projectId: number | null; projectSlug: string | null; projectTitle: string; title: string; place: string | null;
  authorId: string | null; statusAvatar?: Avatar; snippet: string | null; createdAt: string; unread: boolean; resolved: boolean; mentioned: boolean; toMe: boolean;
};
/** `waiting` is the bell's count, split between the tabs; `elsewhere` is the part of Project outside the current project. `people` and `projects` are the filter's choices. */
export type NotificationPage = { items: NotificationItem[]; waiting: Record<NotificationTab, number>; elsewhere: number; statusAvailable: boolean; resolvedFilter: boolean; people: { id: string; projectId: number | null; publicName?: string }[]; projects: { id: number; title: string }[] };
export const notificationTypes = ["reply", "mention", "update", "comment", "status"] as const;
export type NotificationType = (typeof notificationTypes)[number];
/** Project is replies and mentions. Social is statuses, project updates and the comments on them (#727). */
export type NotificationTab = "project" | "social";
export const notificationTab = (type: NotificationType): NotificationTab => type === "reply" || type === "mention" ? "project" : "social";
/** `project` is the project in use. The Project tab keeps to it unless `scope` is all; Social always covers everything. */
export type NotificationQuery = { project?: string; tab: NotificationTab; scope: "all" | "project"; attention: boolean; /** Only resolved replies. Never together with `attention`. */ resolved?: boolean; unread?: boolean; type?: NotificationType; person?: string; /** One project out of all of them. */ only?: number; before?: string; beforeKey?: string };

const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const count = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const text = (value: unknown, max: number): value is string => typeof value === "string" && value.length <= max;
const time = (value: unknown): value is string => text(value, 48) && /^\d{4}-\d\d-\d\dT/.test(value) && Number.isFinite(Date.parse(value));

export function notificationKey(value: unknown): string | null {
  const match = typeof value === "string" ? /^(commentary|article|update|comment|status):(.+)$/.exec(value) : null;
  if (!match) return null;
  return (match[1] === "commentary" || match[1] === "article" ? /^[1-9]\d{0,14}$/.test(match[2]) : discussionUuid(match[2])) ? match[0] : null;
}
/** Anchor of a row, so returning from a reply lands on it. */
export const notificationAnchor = (key: string) => `notification-${key.replace(":", "-")}`;

export function parseNotificationQuery(input: Record<string, unknown>): NotificationQuery {
  const project = text(input.project, 160) && slug.test(input.project) ? input.project : undefined;
  const beforeKey = notificationKey(input.beforeKey);
  const asked = notificationTypes.find(item => item === input.type), tab = input.tab === "social" || (input.tab === undefined && asked && notificationTab(asked) === "social") ? "social" : "project";
  const type = asked && notificationTab(asked) === tab ? asked : undefined, scope = tab === "social" || input.scope === "all" ? "all" : "project";
  return {
    ...(project ? { project } : {}), tab, scope, attention: tab === "project" && input.attention === "1", ...(tab === "project" && input.attention !== "1" && input.resolved === "1" ? { resolved: true } : {}), ...(input.unread === "1" ? { unread: true } : {}), ...(type ? { type } : {}),
    ...(discussionUuid(input.person) ? { person: input.person as string } : {}), ...(scope === "all" && typeof input.only === "string" && /^[1-9]\d{0,14}$/.test(input.only) ? { only: Number(input.only) } : {}),
    ...(time(input.before) && beforeKey ? { before: input.before, beforeKey } : {}),
  };
}
export function notificationsHref(query: NotificationQuery, { key, notice = false }: { key?: string; notice?: boolean } = {}): string {
  const params = new URLSearchParams();
  if (query.project) params.set("project", query.project);
  if (query.tab === "social") params.set("tab", "social");
  else if (query.scope === "all") params.set("scope", "all");
  if (query.attention && query.tab === "project") params.set("attention", "1");
  else if (query.resolved && query.tab === "project") params.set("resolved", "1");
  if (query.unread) params.set("unread", "1");
  if (query.type) params.set("type", query.type);
  if (query.person) params.set("person", query.person);
  if (query.only && query.scope === "all") params.set("only", String(query.only));
  if (query.before && query.beforeKey) { params.set("before", query.before); params.set("beforeKey", query.beforeKey); }
  if (notice) params.set("notice", "unavailable");
  return "/review" + (params.size ? "?" + params : "") + (key ? "#" + notificationAnchor(key) : "");
}
/** The way back from a reply: only this list, at the row that was opened. */
export function notificationReturn(raw: unknown, kind: "commentary" | "article", reply: number): string | undefined {
  if (!text(raw, 500) || !raw.startsWith("/review")) return undefined;
  try {
    const url = new URL(raw, "https://drashx.com"), key = `${kind}:${reply}`;
    if (url.origin !== "https://drashx.com" || url.pathname !== "/review" || url.hash !== "#" + notificationAnchor(key)) return undefined;
    return notificationsHref(parseNotificationQuery(Object.fromEntries(url.searchParams)), { key });
  } catch { return undefined; }
}

function decodeItem(raw: unknown): NotificationItem | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>, key = notificationKey(r.key), kind = r.kind;
  if (!key || (kind !== "commentary" && kind !== "article" && kind !== "update" && kind !== "comment" && kind !== "status") || !key.startsWith(kind + ":")) return null;
  const status = kind === "status";
  if ((status ? r.project_id !== null || !discussionUuid(r.author_id) : !count(r.project_id)) || !text(r.project_title, 400) || !text(r.item_title, 400) || !time(r.created_at)) return null;
  if (typeof r.unread !== "boolean" || typeof r.resolved !== "boolean" || typeof r.mentioned !== "boolean" || typeof r.direct_reply !== "boolean") return null;
  const reply = kind === "commentary" || kind === "article";
  if ((reply || status) && !text(r.snippet, 400)) return null;
  if (status && (r.project_slug !== null || r.project_title !== "" || r.resolved || r.mentioned || r.direct_reply)) return null;
  if (kind === "commentary" && (!text(r.book_title, 200) || !count(r.chapter_number) || !count(r.verse_number))) return null;
  const statusAvatar = status ? parseAvatar(r.avatar_look) : null;
  return {
    key, kind, projectId: status ? null : r.project_id as number, projectSlug: text(r.project_slug, 160) ? r.project_slug : null, projectTitle: r.project_title, title: r.item_title, createdAt: r.created_at,
    place: kind === "commentary" ? `${r.book_title} ${r.chapter_number}:${r.verse_number}` : null,
    authorId: typeof r.author_id === "string" ? r.author_id : null, ...(statusAvatar ? { statusAvatar } : {}), snippet: reply || status ? r.snippet as string : null,
    unread: r.unread, resolved: r.resolved, mentioned: r.mentioned, toMe: r.direct_reply,
  };
}
/** Null when anything is unreadable, so a failure is never shown as an empty list. */
export function decodeNotifications(raw: unknown): NotificationPage | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.items) || r.items.length > 51 || !count(r.waiting) || !count(r.waiting_project) || !count(r.waiting_social) || !count(r.waiting_elsewhere) || !Array.isArray(r.people) || !Array.isArray(r.projects)) return null;
  const people = r.people.flatMap(person => discussionUuid(person?.id) && (count(person.project_id) || (person.project_id === null && text(person.public_name, 400))) ? [{ id: person.id as string, projectId: person.project_id as number | null, ...(text(person.public_name, 400) ? { publicName: person.public_name } : {}) }] : []);
  const projects = r.projects.flatMap(project => count(project?.id) && text(project.title, 400) ? [{ id: project.id as number, title: project.title }] : []);
  const items = r.items.map(decodeItem);
  if (r.status_enabled !== true && items.some(item => item?.kind === "status")) return null;
  return items.every(item => item !== null) && new Set(items.map(item => item.key)).size === items.length ? { items, waiting: { project: r.waiting_project, social: r.waiting_social }, elsewhere: r.waiting_elsewhere, statusAvailable: r.status_enabled === true, resolvedFilter: r.resolved_filter === true, people, projects } : null;
}

const minute = 60_000, hour = 60 * minute, day = 24 * hour;
/** "32 min ago", "1 day ago", "last Thursday", "1 week ago", then the date. */
export function timeAgo(iso: string, now: number, timeZone?: string): string {
  const then = new Date(iso), age = now - then.getTime(), ago = (size: number, one: string, many = one) => { const n = Math.floor(age / size); return `${n} ${n === 1 ? one : many} ago`; };
  if (age < minute) return "just now";
  if (age < hour) return ago(minute, "min");
  if (age < day) return ago(hour, "hr");
  if (age < 2 * day) return "1 day ago";
  if (age < 7 * day) return `last ${new Intl.DateTimeFormat("en", { weekday: "long", timeZone }).format(then)}`;
  if (age < 28 * day) return ago(7 * day, "week", "weeks");
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone }).format(then);
}
