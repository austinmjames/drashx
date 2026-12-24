import { signupNextPath } from "./signup-retry";

export type ConfirmationResendResult = "idle" | "invalid" | "unavailable" | "requested";
export function confirmationEmail(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const email = input.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email) ? email : null;
}

/** Keep redirects on our configured canonical origin, or the isolated QA host. */
export function confirmationResendRedirect(origin: string, next: unknown) {
  const url = new URL("/auth/confirm", origin);
  url.searchParams.set("next", signupNextPath(next));
  return url.toString();
}
