// First-party preference only. This module never talks to any analytics provider.
// Advance the notice version if the purposes or vendors materially change.
export const analyticsPreferenceKey = "drashx.analytics-choice";
export const analyticsNoticeVersion = 2;
/** "allow" adds Google signals and advertising cookies; "basic" does not. A yes is kept for a year, and a no for six months. */
export const analyticsPreferenceLifetime = { allow: 365 * 24 * 60 * 60 * 1_000, basic: 365 * 24 * 60 * 60 * 1_000, decline: 180 * 24 * 60 * 60 * 1_000 };

export type AnalyticsChoice = "allow" | "basic" | "decline";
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
    if (version !== analyticsNoticeVersion || (choice !== "allow" && choice !== "basic" && choice !== "decline") ||
      typeof chosenAt !== "number" || !Number.isSafeInteger(chosenAt) || chosenAt <= 0 ||
      chosenAt > now || now - chosenAt >= analyticsPreferenceLifetime[choice]) return null;
    return { version, chosenAt, choice };
  } catch { return null; }
}

/** Where the choice may be asked: everywhere except while signing in, joining or accepting terms, so it never blinks in and out between pages. */
export function mayAskAboutAnalytics(pathname: string) {
  return !/^\/(?:login|register|auth|join|invite|account|legal\/accept)(?:\/|$)/.test(pathname);
}

export const analyticsVisitPattern = /^[1-9]\d{0,9}\.[1-9]\d{0,9}$/;
