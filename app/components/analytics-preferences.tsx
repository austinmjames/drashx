"use client";

import Link from "next/link";
import { ChevronRight, Shield } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import {
  getAnalyticsChoice, rememberAccountChoice, setAnalyticsChoice, subscribeAnalyticsChoice, type AnalyticsChoiceSnapshot,
} from "@/lib/analytics-preference-store";
import { cookieValue, visitorCookie, visitorFrom } from "@/lib/analytics-choice";
import { makeAnalyticsPreference, mayAskAboutAnalytics, type AnalyticsChoice, type AnalyticsPreference } from "@/lib/analytics-privacy";
import { analyticsPage, campaignQuery, countEvent, countPage, referringSite, startAnalytics, stopAnalytics, type AnalyticsMode } from "@/lib/analytics-tag";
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
    <button type="button" className={choicesClass} onClick={() => onChoose("allow")}>Allow analytics</button>
    <button type="button" className={choicesClass} onClick={() => onChoose("decline")}>No thanks</button>
  </div>;
}

/** Saves the answer here at once, then in the longer-lasting cookie and the account. */
function choose(choice: AnalyticsChoice) {
  if (!setAnalyticsChoice(choice)) return false;
  void remember(makeAnalyticsPreference(choice));
  return true;
}
async function remember(answer: AnalyticsPreference | null) {
  await fetch("/api/analytics/choice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(answer), cache: "no-store", keepalive: true }).catch(() => { /* The answer still holds in this browser. */ });
}
const createdKey = "drashx.analytics-counted";
/** True once per tab for each kind of event a page address announces, so a reload does not count it again. */
function firstTime(what: string) {
  try { const seen = window.sessionStorage.getItem(createdKey) ?? ""; if (seen.split(" ").includes(what)) return false; window.sessionStorage.setItem(createdKey, `${seen} ${what}`.trim().slice(-400)); return true; }
  catch { return false; }
}

export function AnalyticsConsent({ asksFirst, member, saved }: AnalyticsVisitor) {
  const pathname = usePathname();
  rememberAccountChoice(saved);
  const choice = useAnalyticsPreference();
  const [error, setError] = useState("");
  const headingId = useId();
  const counted = useRef<string | null>(null), wasMember = useRef(Boolean(member));
  const mode: AnalyticsMode = choice === "allow" ? "full" : choice === "unselected" && !asksFirst ? "basic" : "off";
  const settled = choice !== null;

  useEffect(() => {
    if (!settled) return;
    if (mode === "off") { stopAnalytics(); counted.current = null; return; }
    const page = pathname && window.location.pathname === pathname ? analyticsPage(pathname) : null;
    if (!page) return;
    let stopped = false;
    const run = async () => {
      let visitor = visitorFrom(cookieValue(document.cookie, visitorCookie));
      if (!visitor) {
        const now = getAnalyticsChoice();
        await remember(now === "allow" ? makeAnalyticsPreference("allow") : null);
        visitor = visitorFrom(cookieValue(document.cookie, visitorCookie));
      }
      const now = getAnalyticsChoice();
      if (stopped || (now !== "allow" && !(now === "unselected" && !asksFirst))) return;
      startAnalytics(mode, { visitor, member });
      if (counted.current !== pathname) {
        const arrival = counted.current === null;
        counted.current = pathname;
        countPage(page, { member: Boolean(member), ...(arrival ? { query: campaignQuery(window.location.search), referrer: referringSite(document.referrer, window.location.origin) } : {}) });
        if (page.path === "/register/check-email" && firstTime("sign_up")) countEvent("sign_up");
        if (new URLSearchParams(window.location.search).get("created") === "1" && firstTime(`created-${pathname.split("/")[2]}`)) countEvent("project_created");
      }
      if (member && !wasMember.current) countEvent("login");
      wasMember.current = Boolean(member);
    };
    void run();
    return () => { stopped = true; };
  }, [asksFirst, member, mode, pathname, settled]);

  if (!pathname || !mayAskAboutAnalytics(pathname) || (choice !== "unselected" && !error)) return null;
  return <aside aria-labelledby={headingId}
    className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 mx-auto grid gap-2 rounded-2xl bg-md-dialog p-4 text-fg-primary shadow-xl ring-1 ring-border-subtle sm:max-w-md xl:bottom-4 md:m-0 md:start-auto md:end-4">
    <h2 id={headingId} className="text-sm font-semibold">Optional analytics</h2>
    <p className="text-sm leading-snug text-fg-secondary">{asksFirst ? "Allow Google Analytics to count visits and show us who DrashX reaches?" : "Google Analytics counts visits here. Allow it to also show us who DrashX reaches?"} We never send what you read, write, or search for. <Link href="/legal/privacy" className="underline underline-offset-2">Privacy Policy</Link></p>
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
        choice === "allow" ? "Analytics is on. Choose No thanks to turn it off." : choice === "decline" ? "Analytics is off." : "You have not chosen yet. Choose No thanks to keep analytics off."}
      footer={<button type="button" className={actionButtonClass("quiet")} onClick={() => setOpen(false)}>Close</button>}>
      {choice !== "protected" && <div className="mt-3"><AnalyticsChoices onChoose={next => {
        if (choose(next)) setOpen(false);
        else setError("Your preference couldn’t be saved. Analytics is off in this tab.");
      }}/></div>}
      {error && <div className="mt-2"><StatusNotice tone="error">{error}</StatusNotice></div>}
    </ModalDialog>}
  </>;
}
