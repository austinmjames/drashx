import { signupNextPath } from "./signup-retry";

export type RecoveryRequestResult = "idle" | "invalid" | "unavailable" | "requested";
export type RecoveryResetResult = "idle" | "invalid-password" | "password-mismatch" | "invalid-link" | "reset-failed" | "changed" | "changed-signout-incomplete";
export const recoveryResetPath = "/auth/recovery/reset";
export function validRecoveryToken(value: unknown): value is string {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{20,512}$/.test(value);
}

export function recoveryTokenFromFragment(fragment: string): string | null {
  if (fragment.length > 1024) return null;
  const fields = new URLSearchParams(fragment.startsWith("#") ? fragment.slice(1) : fragment);
  if ([...fields.keys()].length !== 1) return null;
  const token = fields.get("token_hash");
  return validRecoveryToken(token) ? token : null;
}

export function recoveryPassword(password: unknown, confirmation: unknown): "valid" | "invalid-password" | "password-mismatch" {
  if (typeof password !== "string" || password.length < 6 || password.length > 1024) return "invalid-password";
  return password === confirmation ? "valid" : "password-mismatch";
}

/** Preserve safe login return paths on the request screen; never include them in recovery mail. */
export function recoveryLoginPath(next: unknown) {
  const safe = signupNextPath(next);
  return `/login?next=${encodeURIComponent(safe)}`;
}
