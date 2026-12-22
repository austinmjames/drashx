import { normalizeFullName } from "@/lib/profile";

export type AccountNameSnapshot = { name: string | null; revision: string | null };
export type AccountNameResult =
  | { ok: true; snapshot: AccountNameSnapshot }
  | { ok: false; kind: "invalid" | "unavailable" | "conflict" | "account"; message: string; snapshot?: AccountNameSnapshot };

export function validAccountNameSnapshot(value: unknown): value is AccountNameSnapshot {
  if (!value || typeof value !== "object") return false;
  const row = value as AccountNameSnapshot;
  return (row.name === null || (typeof row.name === "string" && row.name.length <= 80))
    && (typeof row.revision === "string" && Number.isFinite(Date.parse(row.revision)) || row.revision === null && row.name === null);
}

export function parseAccountName(value: unknown, undo: boolean): { name: string | null } | { error: string } {
  if (undo && value === null) return { name: null };
  const result = normalizeFullName(value);
  return "error" in result ? { error: result.error === "long" ? "Use a full name of 80 characters or fewer." : "Enter your full name." } : result;
}
