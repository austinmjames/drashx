"use client";

import Link from "next/link";
import { ChevronRight, Shield, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import {
  getAnalyticsChoice, setAnalyticsChoice, subscribeAnalyticsChoice, type AnalyticsChoiceSnapshot,
} from "@/lib/analytics-preference-store";
import { analyticsNoticeVersion, analyticsVisitPattern, mayAskAboutAnalytics, publicAnalyticsPage, type AnalyticsChoice } from "@/lib/analytics-privacy";
import { accountSecondaryButtonClass } from "./account-fields";
import { StatusNotice } from "./status-notice";

const pendingSnapshot = (): AnalyticsChoiceSnapshot | null => null;
function useAnalyticsPreference() {
  return useSyncExternalStore(subscribeAnalyticsChoice, getAnalyticsChoice, pendingSnapshot);
}

const choicesClass = "inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-border-control px-3 text-center text-sm font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";
function AnalyticsChoices({ onChoose }: { onChoose: (choice: AnalyticsChoice) => void }) {
  return <div className="flex flex-wrap gap-2">
    <button type="button" className={choicesClass} onClick={() => onChoose("allow")}>Allow analytics</button>
    <button type="button" className={choicesClass} onClick={() => onChoose("decline")}>No thanks</button>
  </div>;
}

const visitKey = "drashx.analytics-visit";
/** One random number for this tab, kept through reloads so a reload is not a new visitor. It is dropped when analytics is turned off. */
function visitId() {
  try { const kept = window.sessionStorage.getItem(visitKey); if (kept && analyticsVisitPattern.test(kept)) return kept; } catch { /* a new one is made */ }
  const pair = crypto.getRandomValues(new Uint32Array(2)), made = `${pair[0] || 1}.${pair[1] || 1}`;
  try { window.sessionStorage.setItem(visitKey, made); } catch { /* it lasts until the next reload */ }
  return made;
}
function forgetVisit() { try { window.sessionStorage.removeItem(visitKey); } catch { /* nothing was kept */ } }

export function AnalyticsConsent() {
  const pathname = usePathname();
  const choice = useAnalyticsPreference();
  const [error, setError] = useState("");
  const headingId = useId();
  const last = useRef("");
  const visit = useRef<string | null>(null);
  const page = pathname ? publicAnalyticsPage(pathname) : null;

  useEffect(() => {
    if (choice !== "allow") {
      if (choice !== null) forgetVisit();
      visit.current = null;
      last.current = "";
      return;
    }
    if (!page) { last.current = ""; return; }
    if (!pathname || getAnalyticsChoice() !== "allow" || window.location.pathname !== pathname || last.current === pathname) return;
    visit.current ??= visitId();
    last.current = pathname;
    const controller = new AbortController();
    void fetch("/api/metrics/public-page", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version: analyticsNoticeVersion, page, visit: visit.current }),
      credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store", signal: controller.signal,
    }).catch(() => { /* Optional metrics never interrupt reading. */ });
    return () => controller.abort();
  }, [choice, page, pathname]);

  if (!pathname || !mayAskAboutAnalytics(pathname) || (choice !== "unselected" && !error)) return null;
  return <aside aria-labelledby={headingId}
    className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 mx-auto grid gap-2 rounded-2xl bg-md-dialog p-4 text-fg-primary shadow-xl ring-1 ring-border-subtle sm:max-w-md md:bottom-4 md:m-0 md:start-auto md:end-4">
    <h2 id={headingId} className="text-sm font-semibold">Optional analytics</h2>
    <p className="text-sm leading-snug text-fg-secondary">Allow Google Analytics to count visits to public pages? We don’t send your projects, writing, or search terms. <Link href="/legal/privacy" className="underline underline-offset-2">Privacy Policy</Link></p>
    <AnalyticsChoices onChoose={next => {
      setError(setAnalyticsChoice(next) ? "" : "Your choice couldn’t be saved. Analytics is off.");
    }}/>
    {error && <StatusNotice tone="error">{error}</StatusNotice>}
  </aside>;
}

export function AnalyticsPreferences({row=false}:{row?:boolean} = {}) {
  const choice = useAnalyticsPreference();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const headingId = useId();
  const [error, setError] = useState("");
  return <>
    <button ref={trigger} type="button" aria-haspopup="dialog"
      className={row?"flex min-h-11 w-full min-w-0 items-center gap-3 rounded-lg px-2 py-2 text-start text-sm hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring":"inline-flex min-h-11 min-w-0 items-center gap-2 rounded-full px-2 text-start text-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring md:px-3"}
      onClick={() => { setError(""); dialog.current?.showModal(); }}>
      <Shield aria-hidden="true" className="size-4 shrink-0"/><span className={row?"flex-1":undefined}>Analytics preferences</span>{row&&<ChevronRight className="size-4 shrink-0 text-fg-secondary rtl:rotate-180" aria-hidden="true"/>}
    </button>
    <dialog ref={dialog} aria-labelledby={headingId} onClose={() => trigger.current?.focus({preventScroll:true})}
      className="fixed inset-0 m-auto w-[min(26rem,calc(100%-2rem))] rounded-2xl bg-md-dialog p-4 text-fg-primary shadow-xl ring-1 ring-border-subtle backdrop:bg-scrim/45">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 id={headingId} className="font-semibold">Analytics preferences</h2>
        <button type="button" aria-label="Close analytics preferences"
          className={`${accountSecondaryButtonClass} !min-h-11 min-w-11 !px-0`} onClick={() => dialog.current?.close()}>
          <X className="size-4" aria-hidden="true"/>
        </button>
      </div>
      <p className="mb-3 text-sm leading-snug text-fg-secondary">
        {choice === "protected" ? "Your browser’s privacy signal keeps analytics off." :
          choice === "allow" ? "Analytics is on. Choose No thanks to turn it off." : "Analytics is off."}
      </p>
      {choice !== "protected" && <AnalyticsChoices onChoose={next => {
        if (setAnalyticsChoice(next)) dialog.current?.close();
        else setError("Your preference couldn’t be saved. Analytics is off in this tab.");
      }}/>}
      {error && <div className="mt-2"><StatusNotice tone="error">{error}</StatusNotice></div>}
    </dialog>
  </>;
}
