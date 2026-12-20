import { analyticsPreferenceKey, makeAnalyticsPreference, readAnalyticsPreference, type AnalyticsChoice } from "./analytics-privacy";

const localChange = "drashx:analytics-preference";
const failedWithdrawalKey = "drashx:analytics-withdrawal";
const withdrawalChannelName = "drashx:analytics-withdrawal";
const withdrawalMessage = "decline";
let declinedForTab = false;
export type AnalyticsChoiceSnapshot = AnalyticsChoice | "unselected" | "protected";

function privacyPreferenceEnabled() {
  return (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
}

function rememberTabDenial() {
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

export function getAnalyticsChoice(): AnalyticsChoiceSnapshot {
  if (typeof window === "undefined") return "unselected";
  if (privacyPreferenceEnabled()) return "protected";
  if (tabHasDenial()) return "decline";
  try {
    const raw = window.localStorage.getItem(analyticsPreferenceKey);
    const choice = readAnalyticsPreference(raw)?.choice ?? "unselected";
    if (choice === "allow" && raw !== null) {
      // A readable old allowance is not enough when the browser cannot persist a
      // withdrawal. The identical value does not create a new storage entry or
      // fire cross-tab events in browsers that permit preferences normally.
      try { window.localStorage.setItem(analyticsPreferenceKey, raw); }
      catch { return "decline"; }
    }
    return choice;
  } catch { return "unselected"; }
}

export function setAnalyticsChoice(choice: AnalyticsChoice): boolean {
  if (typeof window === "undefined" || (choice === "allow" && privacyPreferenceEnabled())) return false;
  try {
    window.localStorage.setItem(analyticsPreferenceKey, JSON.stringify(makeAnalyticsPreference(choice)));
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
