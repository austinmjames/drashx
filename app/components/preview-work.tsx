"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import { publicWorkPath, type WorkPreview } from "@/lib/public-work-publication";
import { publicWorkExcerpt } from "@/lib/public-work-sharing";
import { actionButtonClass } from "./action-button";
import { infoPillClass } from "./neutral-pill";

/** Owner-chosen samples of already published work (#577). Swipe, or use the buttons. */
export function PreviewWork({ works }: { works: WorkPreview[] }) {
  const strip = useRef<HTMLUListElement>(null), [active, setActive] = useState(0);
  if (!works.length) return null;
  const cards = () => [...(strip.current?.children ?? [])] as HTMLElement[];
  // Measured from the strip's start edge, so right-to-left pages count the same way.
  const distance = (card: HTMLElement) => { const a = card.getBoundingClientRect(), b = strip.current!.getBoundingClientRect(); return getComputedStyle(strip.current!).direction === "rtl" ? a.right - b.right : a.left - b.left; };
  function settle() {
    const el = strip.current!, all = cards();
    const ended = Math.abs(el.scrollLeft) + el.clientWidth >= el.scrollWidth - 2 && el.scrollWidth > el.clientWidth;
    setActive(ended ? all.length - 1 : all.reduce((best, card, i) => Math.abs(distance(card)) < Math.abs(distance(all[best])) ? i : best, 0));
  }
  function show(index: number) {
    const card = cards()[index];
    if (!card) return;
    strip.current!.scrollBy({ left: distance(card), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    setActive(index);
  }
  return <section aria-labelledby="preview-work-title" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 rounded-2xl bg-md-surface-container py-4">
    <div className="flex min-h-11 min-w-0 items-center justify-between gap-2 px-4">
      <h2 id="preview-work-title" className="text-lg font-semibold">Preview work</h2>
      {works.length > 1 && <div className="flex shrink-0 items-center gap-1">
        <span role="status" dir="ltr" className="px-1 text-sm text-fg-secondary tabular-nums"><span className="sr-only">Showing </span>{active + 1} of {works.length}</span>
        <button type="button" aria-label="Previous sample" aria-disabled={active === 0 || undefined} onClick={() => show(active - 1)} className={`${actionButtonClass("quiet", true)} aria-disabled:opacity-45`}><ChevronLeft aria-hidden="true" className="size-5 rtl:-scale-x-100" /></button>
        <button type="button" aria-label="Next sample" aria-disabled={active === works.length - 1 || undefined} onClick={() => show(active + 1)} className={`${actionButtonClass("quiet", true)} aria-disabled:opacity-45`}><ChevronRight aria-hidden="true" className="size-5 rtl:-scale-x-100" /></button>
      </div>}
    </div>
    <ul ref={strip} onScroll={settle} className="flex min-w-0 snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {works.map((work, index) => { const text = publicWorkExcerpt(work.opening, 260); return <li key={work.id} aria-current={index === active || undefined} className={`grid shrink-0 snap-start content-start gap-2 rounded-xl bg-surface p-4 ${works.length > 1 ? "w-[calc(100%-1.5rem)] sm:w-80" : "w-full"}`}>
        <span className={`${infoPillClass} w-fit`}>{work.kind === "article" ? "Article" : "Commentary"}</span>
        <h3 dir="auto" className="font-semibold wrap-anywhere">{work.title}</h3>
        <p className="text-sm text-fg-secondary wrap-anywhere"><bdi>{work.reference}</bdi>{work.byline && <> · <bdi>{work.byline}</bdi></>}</p>
        <p dir="auto" className="text-sm leading-6 whitespace-pre-line wrap-anywhere">{text}</p>
        <Link href={publicWorkPath(work.id)} aria-label={`${work.long || text.endsWith("…") ? "Read more" : "Open"}: ${work.title}`} className="inline-flex min-h-11 w-fit items-center font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring">{work.long || text.endsWith("…") ? "Read more" : "Open"}</Link>
      </li>; })}
    </ul>
  </section>;
}
