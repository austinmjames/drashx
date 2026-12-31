"use client";

import { X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { hideAllTips, markTipsSeen, tipsWanted, tipSteps, type TipScreen } from "@/lib/screen-tips";

/** Not covered, and not behind an open dialog, where neither the control nor the tip could be pressed. */
const usable = (node: Element) => node.getClientRects().length > 0 && !node.closest("[inert]") && [...document.querySelectorAll("dialog:modal")].every(open => open.contains(node));
/** The page's top bar and, on a phone, its bottom bar are not free space. */
function frame() {
  const top = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
  return { top: Math.max(0, top) + 4, bottom: innerHeight - (innerWidth < 768 ? 88 : 12) };
}
function targetOf(selector: string) {
  const all = [...document.querySelectorAll(selector)].filter(usable), view = frame();
  return all.find(node => { const box = node.getBoundingClientRect(); return box.top >= view.top && box.bottom <= view.bottom; }) ?? all[0] ?? null;
}

/** Short steps on the first visit, each pointing at its control. The page stays usable: nothing is dimmed, blocked or moved. */
export function ScreenTip({ screen }: { screen: TipScreen }) {
  const card = useRef<HTMLElement>(null), arrow = useRef<HTMLSpanElement>(null), [run, setRun] = useState<{ steps: number[]; at: number } | null>(null);
  const steps = tipSteps[screen], step = run && steps[run.steps[run.at]];
  useEffect(() => {
    // After the page has settled, so no tip shows over a loading screen.
    const timer = setTimeout(() => {
      const found = tipsWanted(screen) ? steps.flatMap((item, index) => targetOf(item.target) ? [index] : []) : [];
      setRun(found.length ? { steps: found, at: 0 } : null);
    }, 700);
    return () => clearTimeout(timer);
  }, [screen, steps]);

  const end = useCallback((target?: Element | null) => {
    if (target instanceof HTMLElement && card.current?.contains(document.activeElement)) (target.matches("a,button,input") ? target : target.querySelector<HTMLElement>("input,button"))?.focus({ preventScroll: true });
    setRun(null);
  }, []);
  const next = useCallback(() => {
    if (!run) return;
    if (run.at + 1 === run.steps.length) return end(targetOf(steps[run.steps[run.at]].target));
    const target = targetOf(steps[run.steps[run.at + 1]].target), view = frame(), box = target?.getBoundingClientRect();
    if (box && (box.top < view.top || box.bottom > view.bottom)) target?.scrollIntoView({ block: "center" });
    setRun({ ...run, at: run.at + 1 });
  }, [end, run, steps]);

  useEffect(() => {
    const panel = card.current;
    if (!panel || !step) return;
    let target = targetOf(step.target), waiting = 0;
    function place() {
      waiting = 0;
      if (!panel || !step) return;
      if (!target?.isConnected || !usable(target)) target = targetOf(step.target);
      const box = target?.getBoundingClientRect(), view = frame();
      if (!box || !box.width || box.top < view.top || box.bottom > view.bottom) { panel.style.visibility = "hidden"; return; }
      const { width, height } = panel.getBoundingClientRect(), page = document.documentElement.clientWidth, gap = 12;
      const fitsBelow = box.bottom + gap + height <= view.bottom, fitsAbove = box.top - gap - height >= view.top;
      // On a short viewport or with the keyboard open, hide rather than
      // clipping the card over navigation or covering the pointed control.
      if (!fitsBelow && !fitsAbove) { panel.style.visibility = "hidden"; return; }
      const above = !fitsBelow;
      const middle = box.left + Math.min(box.width, 320) / 2, left = Math.max(12, Math.min(page - width - 12, middle - 40));
      panel.style.left = `${left}px`;
      panel.style.top = `${above ? box.top - gap - height : box.bottom + gap}px`;
      panel.dataset.side = above ? "above" : "below";
      if (arrow.current) arrow.current.style.left = `${Math.max(16, Math.min(width - 28, middle - left - 6))}px`;
      panel.style.visibility = "visible";
      markTipsSeen(screen);
    }
    const later = () => { waiting ||= requestAnimationFrame(place); };
    // Using the control itself also moves on.
    const used = (event: MouseEvent) => { if (event.target instanceof Node && target?.contains(event.target)) next(); };
    const size = new ResizeObserver(later);
    size.observe(panel); size.observe(document.body);
    later();
    addEventListener("scroll", later, true); addEventListener("resize", later); document.addEventListener("click", used);
    // A press may cover the control or bring it back.
    addEventListener("click", later); addEventListener("keyup", later);
    return () => { cancelAnimationFrame(waiting); size.disconnect(); removeEventListener("scroll", later, true); removeEventListener("resize", later); document.removeEventListener("click", used); removeEventListener("click", later); removeEventListener("keyup", later); };
  }, [next, screen, step]);

  if (!run || !step) return null;
  const last = run.at + 1 === run.steps.length, close = () => end(targetOf(step.target));
  return <aside ref={card} data-tip={screen} data-nosnippet="" aria-label="Tip" style={{ visibility: "hidden" }} onKeyDown={event => { if (event.key === "Escape") { event.stopPropagation(); close(); } }}
    className="group/tip pointer-events-none fixed z-25 w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-border-control bg-md-dialog p-2 ps-4 text-fg-primary shadow-lg print:hidden">
    <span ref={arrow} aria-hidden="true" className="absolute size-3 rotate-45 border-border-control bg-md-dialog group-data-[side=above]/tip:-bottom-[7px] group-data-[side=above]/tip:border-r group-data-[side=above]/tip:border-b group-data-[side=below]/tip:-top-[7px] group-data-[side=below]/tip:border-t group-data-[side=below]/tip:border-l" />
    <div className="flex items-center justify-between"><p className="text-xs text-fg-secondary tabular-nums">{run.at + 1} of {run.steps.length}</p>
      <button type="button" aria-label="Dismiss tips" title="Dismiss tips" onClick={close} className={actionButtonClass("quiet", true)+" pointer-events-auto"}><X aria-hidden="true" strokeWidth={1.5} className="size-4" /></button></div>
    <p role="status" className="pe-2 text-sm leading-6">{step.text}</p>
    <div className="mt-1 flex items-center justify-between"><button type="button" onClick={() => { hideAllTips(); close(); }} className="pointer-events-auto min-h-11 text-sm text-fg-secondary hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring">Hide all tips</button>
      <button type="button" onClick={next} className={actionButtonClass("tonal")+" pointer-events-auto"}>{last ? "Done" : "Next"}</button></div>
  </aside>;
}
