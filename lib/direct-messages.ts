import { parseAvatarSelection, type AvatarSelection } from "./avatar-selection";
import { usernameShape } from "./username-status";
import { MESSAGE_AUDIENCES, type MessageAudience } from "./message-request-audience";

// Private messages (#272). The database decides everything; this only checks its answers. Anything unexpected reads as null.
export const MESSAGE_MAX = 2000;
export const MESSAGE_PAGE = 50;
export const messageAudienceOptions: { value: MessageAudience; label: string }[] = [
  { value: "off", label: "No one" }, { value: "friends", label: "Friends" }, { value: "followers", label: "Followers" }, { value: "public", label: "Everyone" }];
export const REPORT_REASONS = [{ value: "spam", label: "Spam" }, { value: "harassment", label: "Harassment" }, { value: "threat", label: "Threat" }, { value: "other", label: "Something else" }] as const;
export type MessagePerson = { handle: string | null; name: string | null; avatar: AvatarSelection | null };
export type ConversationRow = MessagePerson & { id: string; at: string; muted: boolean; sent: boolean; preview: string; mine: boolean; unread: boolean };
export type DirectMessage = { id: number; body: string; mine: boolean; at: string };
export type Conversation = MessagePerson & { id: string; muted: boolean; state: "accepted" | "sent" | "request" | "declined"; canSend: boolean; messages: DirectMessage[] };

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const conversationId = (value: unknown): string | null => typeof value === "string" && uuid.test(value) ? value : null;
export const isAudience = (value: unknown): value is MessageAudience => MESSAGE_AUDIENCES.includes(value as MessageAudience);
const record = (value: unknown) => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
const date = (value: unknown): value is string => typeof value === "string" && !Number.isNaN(Date.parse(value));
const person = (r: Record<string, unknown>): MessagePerson => ({ handle: typeof r.handle === "string" && usernameShape.test(r.handle) ? r.handle : null, name: typeof r.name === "string" && r.name.trim() ? r.name : null, avatar: parseAvatarSelection(r.avatar) });
export const personLabel = (p: MessagePerson) => p.name ?? (p.handle ? `@${p.handle}` : "Former member");

export function decodeMessageSettings(value: unknown): { audience: MessageAudience; unread: number } | null {
  const r = record(value);
  return r && isAudience(r.audience) && Number.isSafeInteger(r.unread) && Number(r.unread) >= 0 ? { audience: r.audience, unread: Number(r.unread) } : null;
}
export function decodeConversations(value: unknown): ConversationRow[] | null {
  if (!Array.isArray(value)) return null;
  const rows = value.map(item => {
    const r = record(item), id = conversationId(r?.id);
    if (!r || !id || !date(r.at) || typeof r.preview !== "string" || [r.muted, r.sent, r.mine, r.unread].some(flag => typeof flag !== "boolean")) return null;
    return { ...person(r), id, at: r.at, preview: r.preview, muted: r.muted as boolean, sent: r.sent as boolean, mine: r.mine as boolean, unread: r.unread as boolean };
  });
  return rows.includes(null) ? null : rows as ConversationRow[];
}
export function decodeConversation(value: unknown): Conversation | null {
  const r = record(value), id = conversationId(r?.id);
  if (!r || !id || typeof r.muted !== "boolean" || typeof r.canSend !== "boolean" || !["accepted", "sent", "request", "declined"].includes(String(r.state)) || !Array.isArray(r.messages)) return null;
  const messages = r.messages.map(item => { const m = record(item); return m && Number.isSafeInteger(m.id) && typeof m.body === "string" && typeof m.mine === "boolean" && date(m.at) ? { id: Number(m.id), body: m.body, mine: m.mine, at: m.at } : null; });
  return messages.includes(null) ? null : { ...person(r), id, muted: r.muted, canSend: r.canSend, state: r.state as Conversation["state"], messages: messages as DirectMessage[] };
}
/** Where a Message button goes, or null for no button. The reason is never shown. */
export function messageEntryHref(value: unknown, handle: string): string | null {
  const r = record(value), id = conversationId(r?.id);
  if (!r || !usernameShape.test(handle)) return null;
  return r.state === "open" && id ? `/messages/${id}` : r.state === "request" || r.state === "turn_on" ? `/messages/new?to=${encodeURIComponent(handle)}` : null;
}
export function messageError(code: string | undefined): string {
  if (code === "54000") return "You have reached the message limit. Try again later.";
  if (code === "22023") return `Write between 1 and ${MESSAGE_MAX.toLocaleString("en")} characters.`;
  if (code === "42501" || code === "23505") return "This person can’t be messaged right now.";
  return "Your message was not sent. Try again.";
}

/** What stays in the box once `sent` has gone: only text written after it, or the whole draft if the sent part was changed. */
export function draftAfterSend(current: string, sent: string) {
  return current.startsWith(sent) ? current.slice(sent.length).trimStart() : current;
}
