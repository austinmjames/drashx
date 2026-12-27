import { analyticsPreferenceKey, makeAnalyticsPreference, readAnalyticsPreference, type AnalyticsChoice, type AnalyticsPreference } from "./analytics-privacy";
import { choiceCookie, cookieValue, decodeChoice, encodeChoice, latestChoice } from "./analytics-choice";

const localChange = "drashx:analytics-preference";
const failedWithdrawalKey = "drashx:analytics-withdrawal";
const withdrawalChannelName = "drashx:analytics-withdrawal";
const withdrawalMessage = "decline";
let declinedForTab = false;
let denials = 0;
let accountChoice: AnalyticsPreference | null = null;
let signalled = false;
/** The server saw a Global Privacy Control header. Either signal is enough. */
export function rememberPrivacySignal(signal: boolean) { signalled = signal; }
/** The answer saved with a signed-in account, so a second device does not ask again. */
export function rememberAccountChoice(choice: AnalyticsPreference | null) { accountChoice = choice; }
export type AnalyticsChoiceSnapshot = AnalyticsChoice | "unselected" | "protected";

function privacyPreferenceEnabled() {
  return signalled || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
}

/** Goes up with every no, here or in another tab, so a yes still waiting for the server knows it is out of date. */
export const analyticsDenials = () => denials;

function rememberTabDenial() {
  denials++;
  declinedForTab = true;
  try { window.sessionStorage.setItem(failedWithdrawalKey, "1"); } catch { /* current tab still fails closed */ }
}

function tabHasDenial() {
  if (declinedForTab) return true;
  try { return window.sessionStorage.getItem(failedWithdrawalKey) === "1"; }
  catch { return false; }
}

function broadcastWithdrawal() {
  let channel: BroadcastChannel | null = null;
  try {
    if (!window.BroadcastChannel) return;
    channel = new window.BroadcastChannel(withdrawalChannelName);
    channel.postMessage(withdrawalMessage);
  } catch { /* storage and current-tab protection still apply */ }
  finally { channel?.close(); }
}

/** The whole kept answer, with when it was given. */
export function getAnalyticsAnswer(): AnalyticsPreference | null {
  try { return latestChoice(readAnalyticsPreference(window.localStorage.getItem(analyticsPreferenceKey)), decodeChoice(cookieValue(document.cookie, choiceCookie)), accountChoice); }
  catch { return null; }
}

export function getAnalyticsChoice(): AnalyticsChoiceSnapshot {
  if (typeof window === "undefined") return "unselected";
  if (privacyPreferenceEnabled()) return "protected";
  if (tabHasDenial()) return "decline";
  try {
    const raw = window.localStorage.getItem(analyticsPreferenceKey);
    const kept = latestChoice(readAnalyticsPreference(raw), decodeChoice(cookieValue(document.cookie, choiceCookie)), accountChoice);
    const choice = kept?.choice ?? "unselected";
    if (choice === "allow" || choice === "basic") {
      // A readable old allowance is not enough when the browser cannot persist a
      // withdrawal. The identical value does not create a new storage entry or
      // fire cross-tab events in browsers that permit preferences normally. This
      // also puts back an answer the browser cleared but the cookie or account kept.
      try { window.localStorage.setItem(analyticsPreferenceKey, JSON.stringify(kept)); }
      catch { return "decline"; }
    }
    return choice;
  } catch { return "unselected"; }
}

/** Whether an answer, and a later withdrawal, can be kept here. Asked before a yes goes to the server. */
export function canKeepAnalyticsChoice() {
  if (privacyPreferenceEnabled()) return false;
  try {
    const raw = window.localStorage.getItem(analyticsPreferenceKey);
    window.localStorage.setItem(analyticsPreferenceKey, raw ?? "");
    if (raw === null) window.localStorage.removeItem(analyticsPreferenceKey);
    return true;
  } catch { return false; }
}

export function setAnalyticsChoice(choice: AnalyticsChoice, preference = makeAnalyticsPreference(choice)): boolean {
  if (typeof window === "undefined" || (choice !== "decline" && privacyPreferenceEnabled())) return false;
  if (choice === "decline") denials++;
  try {
    window.localStorage.setItem(analyticsPreferenceKey, JSON.stringify(preference));
    // The server repeats this with a cookie the browser keeps; until then the new answer already counts.
    document.cookie = `${choiceCookie}=${encodeChoice(preference)}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    declinedForTab = false;
    try { window.sessionStorage.removeItem(failedWithdrawalKey); } catch { /* never work around a blocked storage API */ }
    window.dispatchEvent(new Event(localChange));
    return true;
  } catch {
    // No change can initiate or keep collection running if saving fails.
    rememberTabDenial();
    if (choice === "decline") {
      try { window.localStorage.removeItem(analyticsPreferenceKey); } catch { /* unavailable */ }
      broadcastWithdrawal();
    }
    window.dispatchEvent(new Event(localChange));
    return false;
  }
}

export function subscribeAnalyticsChoice(onChange: () => void) {
  const storage = (event: StorageEvent) => {
    if (event.key === analyticsPreferenceKey || event.key === null) onChange();
  };
  let channel: BroadcastChannel | null = null;
  const withdrawal = (event: MessageEvent) => {
    if (event.data !== withdrawalMessage) return;
    rememberTabDenial();
    onChange();
  };
  try {
    if (window.BroadcastChannel) {
      channel = new window.BroadcastChannel(withdrawalChannelName);
      channel.addEventListener("message", withdrawal);
    }
  } catch { channel = null; }
  window.addEventListener("storage", storage);
  window.addEventListener(localChange, onChange);
  window.addEventListener("pageshow", onChange);
  window.addEventListener("focus", onChange);
  const expiryCheck = globalThis.setInterval(onChange, 60_000);
  return () => {
    globalThis.clearInterval(expiryCheck);
    channel?.removeEventListener("message", withdrawal);
    channel?.close();
    window.removeEventListener("storage", storage);
    window.removeEventListener(localChange, onChange);
    window.removeEventListener("pageshow", onChange);
    window.removeEventListener("focus", onChange);
  };
}
