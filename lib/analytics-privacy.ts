// First-party preference only. This module never talks to any analytics provider.
// Advance the notice version if the purposes or vendors materially change.
export const analyticsPreferenceKey = "drashx.analytics-choice";
export const analyticsNoticeVersion = 1;
export const analyticsPreferenceLifetime = 180 * 24 * 60 * 60 * 1_000;

export type AnalyticsChoice = "allow" | "decline";
export type AnalyticsPreference = { version: number; choice: AnalyticsChoice; chosenAt: number };

export function makeAnalyticsPreference(choice: AnalyticsChoice, now = Date.now()): AnalyticsPreference {
  return { choice, version: analyticsNoticeVersion, chosenAt: now };
}

export function readAnalyticsPreference(value: string | null, now = Date.now()): AnalyticsPreference | null {
  if (!value || value.length > 256 || !Number.isSafeInteger(now) || now <= 0) return null;
  try {
    const record: unknown = JSON.parse(value);
    if (!record || typeof record !== "object" || Array.isArray(record)) return null;
    const { version, chosenAt, choice } = record as Record<string, unknown>;
    if (version !== analyticsNoticeVersion || (choice !== "allow" && choice !== "decline") ||
      typeof chosenAt !== "number" || !Number.isSafeInteger(chosenAt) || chosenAt <= 0 ||
      chosenAt > now || now - chosenAt >= analyticsPreferenceLifetime) return null;
    return { version, chosenAt, choice };
  } catch { return null; }
}

export type PublicAnalyticsPage = "home" | "browse" | "public_reader" | "user_guide" | "changelog";

// No URL, query, title, referrer, search term, profile or project ID is returned.
export function publicAnalyticsPage(pathname: string): PublicAnalyticsPage | null {
  if (pathname === "/") return "home";
  if (pathname === "/browse") return "browse";
  if (/^\/read\/[a-z0-9-]{1,60}\/[1-9]\d{0,2}$/.test(pathname)) return "public_reader";
  if (pathname === "/help/user-guide") return "user_guide";
  if (pathname === "/changelog") return "changelog";
  return null;
}

/** Where the choice may be asked: everywhere except while signing in, joining or accepting terms, so it never blinks in and out between pages. */
export function mayAskAboutAnalytics(pathname: string) {
  return !/^\/(?:login|register|auth|join|invite|account|legal\/accept)(?:\/|$)/.test(pathname);
}

export const analyticsVisitPattern = /^[1-9]\d{0,9}\.[1-9]\d{0,9}$/;

export function canUsePublicAnalytics(preference: AnalyticsPreference | null, page: PublicAnalyticsPage | null, privacySignal: boolean) {
  return !privacySignal && page !== null && preference?.choice === "allow";
}
