/** Scope account switching to a single invitation, never a free-form redirect. */
export function inviteAccountSwitchPath(value: unknown): string | null {
  return typeof value === "string" && /^\/invite\/[A-Za-z0-9_-]{16,128}$/.test(value) ? value : null;
}
