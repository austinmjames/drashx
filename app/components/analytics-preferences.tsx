"use client";

import Link from "next/link";
import { ChevronRight, Shield } from "lucide-react";
import { usePathname } from "next/navigation";
import { useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  getAnalyticsAnswer, getAnalyticsChoice, rememberAccountChoice, rememberPrivacySignal, setAnalyticsChoice, subscribeAnalyticsChoice, type AnalyticsChoiceSnapshot,
} from "@/lib/analytics-preference-store";
import { cookieValue, visitorCookie, visitorFrom } from "@/lib/analytics-choice";
import { mayAskAboutAnalytics, type AnalyticsChoice, type AnalyticsPreference } from "@/lib/analytics-privacy";
import { analyticsPage, campaignQuery, countEvent, countPage, pageAddress, pauseAnalytics, referringSite, startAnalytics, stopAnalytics } from "@/lib/analytics-tag";
import type { AnalyticsVisitor } from "@/lib/analytics-visitor";
import { actionButtonClass } from "./action-button";
import { ModalDialog } from "./modal-dialog";
import { StatusNotice } from "./status-notice";

const pendingSnapshot = (): AnalyticsChoiceSnapshot | null => null;
function useAnalyticsPreference() {
  return useSyncExternalStore(subscribeAnalyticsChoice, getAnalyticsChoice, pendingSnapshot);
}

const choicesClass = "inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-border-control px-3 text-center text-sm font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";
function AnalyticsChoices({ onChoose }: { onChoose: (choice: AnalyticsChoice) => void }) {
  return <div className="flex flex-wrap gap-2">
    <button type="button" className={choicesClass} onClick={() => onChoose("allow")}>Allow all</button>
    <button type="button" className={choicesClass} onClick={() => onChoose("basic")}>Basic only</button>
    <button type="button" className={choicesClass} onClick={() => onChoose("decline")}>No thanks</button>
  </div>;
}
function AnalyticsExplained() {
  return <ul className="grid list-disc gap-1 ps-4 text-sm leading-snug text-fg-secondary">
    <li><span className="font-medium text-fg-primary">Basic:</span> visits, location, and device, using Google Analytics cookies.</li>
    <li><span className="font-medium text-fg-primary">All:</span> also age, gender, and interests, using Google signals and advertising cookies.</li>
  </ul>;
}

/** Saves the answer here at once, then in the longer-lasting cookie and the account. */
function choose(choice: AnalyticsChoice) {
  if (!setAnalyticsChoice(choice)) return false;
  const answer = getAnalyticsAnswer();
  if (answer) void remember(answer);
  return true;
}
let lastSave = Promise.resolve();
/** One at a time and in order, so a slow yes cannot land after a later no. The answer keeps the time it was given. */
function remember(answer: AnalyticsPreference) { return lastSave = lastSave.then(() => save(answer)); }
async function save(answer: AnalyticsPreference) {
  await fetch("/api/analytics/choice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(answer), cache: "no-store", keepalive: true }).catch(() => { /* The answer still holds in this browser. */ });
}
const createdKey = "drashx.analytics-counted";
/** True once per tab for each kind of event a page address announces, so a reload does not count it again. */
function firstTime(what: string) {
  try { const seen = window.sessionStorage.getItem(createdKey) ?? ""; if (seen.split(" ").includes(what)) return false; window.sessionStorage.setItem(createdKey, `${seen} ${what}`.trim().slice(-400)); return true; }
  catch { return false; }
}

const signUpKey = "drashx.analytics-sign-up";
/** Remembers that someone just registered, or says so once. The confirmation link often opens in another tab. */
function signUp(now: boolean) {
  try {
    if (now) { window.localStorage.setItem(signUpKey, "1"); return false; }
    const was = window.localStorage.getItem(signUpKey) === "1"; if (was) window.localStorage.removeItem(signUpKey); return was;
  } catch { return false; }
}

/** `verified`: the published policy was confirmed for this page. Without that nothing is asked and Google is never reached. */
export function AnalyticsConsent({ signal, member, saved, verified }: AnalyticsVisitor & { verified: boolean }) {
  const pathname = usePathname();
  rememberPrivacySignal(signal);
  rememberAccountChoice(saved);
  const choice = useAnalyticsPreference();
  const [error, setError] = useState("");
  const headingId = useId();
  const counted = useRef<string | null>(null), wasMember = useRef(Boolean(member));

  // Before the next paint, so a loaded tag is silent as soon as the address becomes a private one.
  useLayoutEffect(() => {
    if (choice === null) return;
    if (choice !== "allow" && choice !== "basic") { stopAnalytics(); counted.current = null; return; }
    const page = verified && pathname && window.location.pathname === pathname ? analyticsPage(pathname) : null;
    if (!page) {
      pauseAnalytics();
      // Coming back to the same page afterwards is a new view.
      if (counted.current !== null) counted.current = "";
      // Counted on the next page that may be, never from here.
      if (pathname === "/register/check-email") signUp(true);
      return;
    }
    let stopped = false;
    const run = async () => {
      let visitor = visitorFrom(cookieValue(document.cookie, visitorCookie));
      if (!visitor) {
        const answer = getAnalyticsAnswer();
        if (answer && answer.choice !== "decline") await remember(answer);
        visitor = visitorFrom(cookieValue(document.cookie, visitorCookie));
      }
      if (stopped || getAnalyticsChoice() !== choice) return;
      const arrival = counted.current === null;
      startAnalytics({ visitor, member, signals: choice === "allow", address: arrival ? pageAddress(page, campaignQuery(window.location.search), referringSite(document.referrer)) : pageAddress(page) });
      if (counted.current !== pathname) {
        counted.current = pathname;
        countPage(Boolean(member));
        if (signUp(false)) countEvent("sign_up");
        if (new URLSearchParams(window.location.search).get("created") === "1" && firstTime(`created-${pathname.split("/")[2]}`)) countEvent("project_created");
      }
      if (member && !wasMember.current) countEvent("login");
      wasMember.current = Boolean(member);
    };
    void run();
    // Silent before the next page is known; it speaks again only if that page may be counted.
    return () => { stopped = true; pauseAnalytics(); };
  }, [choice, member, pathname, verified]);

  if (!verified || !pathname || !mayAskAboutAnalytics(pathname) || (choice !== "unselected" && !error)) return null;
  return <aside aria-labelledby={headingId}
    className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 mx-auto grid gap-2 rounded-2xl bg-md-dialog p-4 text-fg-primary shadow-xl ring-1 ring-border-subtle sm:max-w-md xl:bottom-4 md:m-0 md:start-auto md:end-4">
    <h2 id={headingId} className="text-sm font-semibold">Optional analytics</h2>
    <p className="text-sm leading-snug text-fg-secondary">May Google Analytics count your visits? We never send what you read, write, or search for. <Link href="/legal/privacy" className="underline underline-offset-2">Privacy Policy</Link></p>
    <AnalyticsExplained/>
    <AnalyticsChoices onChoose={next => {
      setError(choose(next) ? "" : "Your choice couldn’t be saved. Analytics is off.");
    }}/>
    {error && <StatusNotice tone="error">{error}</StatusNotice>}
  </aside>;
}

export function AnalyticsPreferences({row=false}:{row?:boolean} = {}) {
  const choice = useAnalyticsPreference();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  return <>
    <button type="button" aria-haspopup="dialog"
      className={row?"flex min-h-11 w-full min-w-0 items-center gap-3 rounded-lg px-2 py-2 text-start text-sm hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring":"inline-flex min-h-11 min-w-0 items-center gap-2 rounded-full px-2 text-start text-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring md:px-3"}
      onClick={() => { setError(""); setOpen(true); }}>
      <Shield aria-hidden="true" className="size-4 shrink-0"/><span className={row?"flex-1":undefined}>Analytics preferences</span>{row&&<ChevronRight className="size-4 shrink-0 text-fg-secondary rtl:rotate-180" aria-hidden="true"/>}
    </button>
    {open && <ModalDialog title="Analytics preferences" onClose={() => setOpen(false)}
      description={choice === "protected" ? "Your browser’s privacy signal keeps analytics off." :
        choice === "allow" ? "All analytics is on." : choice === "basic" ? "Basic analytics is on." : choice === "decline" ? "Analytics is off." : "You have not chosen yet. Analytics is off."}
      footer={<button type="button" className={actionButtonClass("quiet")} onClick={() => setOpen(false)}>Close</button>}>
      {choice !== "protected" && <div className="mt-3 grid gap-3"><AnalyticsExplained/><AnalyticsChoices onChoose={next => {
        if (choose(next)) setOpen(false);
        else setError("Your preference couldn’t be saved. Analytics is off in this tab.");
      }}/></div>}
      {error && <div className="mt-2"><StatusNotice tone="error">{error}</StatusNotice></div>}
    </ModalDialog>}
  </>;
}
