import { parseAvatar } from "./avatar";
import { REPORT_REASONS, type MessagePerson } from "./direct-messages";
import { usernameShape } from "./username-status";

// Site administration (#272). The database decides who is an administrator; this only checks its answers. Anything unexpected reads as null.
export const REPORT_PAGE = 50;
export type MessageReport = { id: number; reason: string; body: string; at: string; closedAt: string | null; sender: MessagePerson; reporter: MessagePerson; senderReports: number };
const record = (value: unknown) => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
const date = (value: unknown): value is string => typeof value === "string" && !Number.isNaN(Date.parse(value));
const person = (value: unknown): MessagePerson | null => { const r = record(value); return r && { handle: typeof r.handle === "string" && usernameShape.test(r.handle) ? r.handle : null, name: typeof r.name === "string" && r.name.trim() ? r.name : null, avatar: parseAvatar(r.avatar_look) }; };

export function decodeAdminAccess(value: unknown): { openReports: number } | null {
  const r = record(value);
  return r && Number.isSafeInteger(r.openReports) && Number(r.openReports) >= 0 ? { openReports: Number(r.openReports) } : null;
}
export function decodeMessageReports(value: unknown): MessageReport[] | null {
  if (!Array.isArray(value)) return null;
  const rows = value.map(item => {
    const r = record(item), sender = person(r?.sender), reporter = person(r?.reporter), reason = REPORT_REASONS.find(option => option.value === r?.reason)?.label;
    return r && sender && reporter && reason && Number.isSafeInteger(r.id) && typeof r.body === "string" && date(r.at) && (r.closedAt === null || date(r.closedAt)) && Number.isSafeInteger(r.senderReports)
      ? { id: Number(r.id), reason, body: r.body, at: r.at, closedAt: r.closedAt as string | null, sender, reporter, senderReports: Number(r.senderReports) } : null;
  });
  return rows.includes(null) ? null : rows as MessageReport[];
}

/** Accounts that may show the VIP badge (#647). */
export function decodeVipAccounts(value: unknown): MessagePerson[] | null {
  if (!Array.isArray(value)) return null;
  const rows = value.map(person);
  return rows.includes(null) ? null : rows as MessagePerson[];
}
