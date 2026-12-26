import { analyticsNoticeVersion, analyticsVisitPattern, readAnalyticsPreference, type AnalyticsPreference } from "./analytics-privacy";

// Set by the server, because Safari deletes what a page stores itself after seven days without a visit.
export const choiceCookie = "dx_analytics";
export const visitorCookie = "dx_visitor";
/** 13 months: long enough to recognize someone who returns yearly. */
export const visitorLifetime = 395 * 24 * 60 * 60;

export const encodeChoice = (preference: AnalyticsPreference) => `${preference.version}.${preference.choice}.${preference.chosenAt}`;
export function decodeChoice(value: string | null | undefined, now = Date.now()) {
  const found = /^(\d{1,4})\.(allow|decline)\.(\d{1,16})$/.exec(value ?? "");
  return found ? readAnalyticsPreference(JSON.stringify({ version: Number(found[1]), choice: found[2], chosenAt: Number(found[3]) }), now) : null;
}
export function cookieValue(cookies: string, name: string) {
  return cookies.split("; ").find(item => item.startsWith(`${name}=`))?.slice(name.length + 1) ?? null;
}
export const visitorFrom = (value: string | null | undefined) => value && analyticsVisitPattern.test(value) ? value : null;

/** The latest answer wins, wherever it was given. */
export function latestChoice(...choices: (AnalyticsPreference | null)[]) {
  return choices.reduce((best, item) => item && item.version === analyticsNoticeVersion && (!best || item.chosenAt > best.chosenAt) ? item : best, null);
}

/** Basic counting may begin before an answer only in the United States outside California. Anywhere else, or when the place is unknown, it waits. */
export function analyticsAsksFirst(country: string | null, region: string | null) {
  return country !== "US" || !region || !/^[A-Z]{2}$/.test(region) || region === "CA";
}
