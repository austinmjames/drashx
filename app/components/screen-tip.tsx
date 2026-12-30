"use client";

import { Lightbulb, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { closeTip, hideAllTips, markTipSeen, type TipScreen } from "@/lib/screen-tips";

const tips: Record<TipScreen, { text: string; guide?: string }> = {
  reader: { text: "Select a verse to open commentary.", guide: "/help/user-guide" },
  map: { text: "Drag to move the map and scroll or pinch to zoom. Select a place for its verses." },
  timeline: { text: "Search for an event, a person or a year. Open an event for its details and sources." },
  project: { text: "Select a verse to write commentary.", guide: "/guides/write-a-verse-by-verse-commentary" },
};
const leaving = new Map<TipScreen, ReturnType<typeof setTimeout>>();
const quiet = "inline-flex min-h-11 items-center text-sm text-fg-secondary underline underline-offset-4 hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring";

/** One hint in the page itself, so it never covers a control. Hidden by the stylesheet unless this device still has to see it. */
export function ScreenTip({ screen, className = "" }: { screen: TipScreen; className?: string }) {
  const card = useRef<HTMLElement>(null), { text, guide } = tips[screen];
  useEffect(() => {
    const node = card.current;
    if (!node) return;
    clearTimeout(leaving.get(screen));
    let seen = false;
    // A link into the middle of a page can open below the tip. It counts once it was on screen.
    const watch = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { seen = true; markTipSeen(screen); watch.disconnect(); } });
    watch.observe(node);
    return () => { watch.disconnect(); if (seen) leaving.set(screen, setTimeout(() => closeTip(screen), 0)); };
  }, [screen]);
  // The focus goes on to what comes after the tip.
  function close(change: () => void) {
    const next = [...document.querySelectorAll<HTMLElement>("main a[href],main button,main input,main [tabindex='0']")].find(item => card.current && !card.current.contains(item) && (card.current.compareDocumentPosition(item) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0 && item.getClientRects().length > 0 && !item.closest("[inert]"));
    change(); next?.focus({ preventScroll: true });
  }
  return <aside ref={card} data-tip={screen} data-nosnippet="" aria-label="Tip" className={className}>
    <div className="flex min-w-0 items-start gap-2 rounded-2xl bg-md-surface-container ps-3">
      <Lightbulb aria-hidden="true" strokeWidth={1.5} className="mt-3 size-5 shrink-0 text-fg-secondary" />
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4"><p className="pt-2.5 text-sm sm:pb-2.5 leading-6 text-fg-primary">{text}</p>
        {guide && <Link prefetch={false} href={guide} className={quiet}>Guide</Link>}
        <button type="button" onClick={() => close(hideAllTips)} className={quiet}>Hide all tips</button></div>
      <button type="button" aria-label="Dismiss tip" title="Dismiss tip" onClick={() => close(() => closeTip(screen))} className={actionButtonClass("quiet", true)}><X aria-hidden="true" strokeWidth={1.5} className="size-5" /></button>
    </div>
  </aside>;
}
