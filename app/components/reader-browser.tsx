"use client";

import { QuranSurahBrowser } from "./quran-surah-browser";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { ReaderNaming } from "@/lib/reader-names";
import { traditionPathForBook } from "@/lib/tradition-browse";
import { expansionReligionForCollection } from "@/lib/browse-expansion-religions";
import { categoryChain } from "@/lib/library";
import { browserView, type BrowserLevel, type ChapterIndex } from "@/lib/reader-navigation";

export const browserChoice = "min-h-11 rounded-xl text-sm hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring aria-[current=location]:bg-md-secondary-container aria-[current=location]:text-md-on-secondary-container";

export type BrowsePosition = { level: BrowserLevel; returnTo?: string };

export function ReaderBrowser({ chapters, location, position, titleId, move, select, close, naming }: {
  chapters: ChapterIndex;
  naming?: ReaderNaming;
  location?: { slug: string; chapter: number; categorySlug: string };
  position: BrowsePosition;
  titleId: string;
  move: (position: BrowsePosition) => void;
  select: (book: string, chapter: number, verse?:number, end?:number) => void;
  close: () => void;
}) {
  const view = browserView(position.level, chapters, naming);
  const root = useRef<HTMLDivElement>(null);
  const currentTraditionPath = view.scope && location ? traditionPathForBook(view.scope, location.slug) : null;
  const currentCategories = location ? categoryChain(location.categorySlug) : [];

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const target = position.level.kind==="category"&&position.level.slug==="quran" ? root.current?.querySelector<HTMLElement>("[data-close]") : [...root.current?.querySelectorAll<HTMLElement>("[data-choice]") ?? []]
        .find(item => item.dataset.choice === position.returnTo)
        ?? root.current?.querySelector<HTMLElement>("[aria-current]")
        ?? root.current?.querySelector<HTMLElement>("[data-choice]")
        ?? root.current?.querySelector<HTMLElement>("[data-close]");
      target?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [position]);

  return (
    <div ref={root}>
      <div className="sticky -top-2 z-10 mb-1 bg-md-dialog py-1">
        <div className="flex items-center gap-1">
          {view.parent && (
            <button type="button" title="Go up one level" aria-label="Go up one level"
              className={`${browserChoice} grid min-w-11 place-items-center`}
              onClick={() => {
                if (!view.parent || position.level.kind === "library") return;
                move({ level: view.parent, returnTo: position.level.slug });
              }}>
              <ChevronLeft aria-hidden="true" className="size-5 rtl:rotate-180" />
            </button>
          )}
          <h2 id={titleId} className="min-w-0 flex-1 px-2 text-sm font-semibold">{view.title}</h2>
          <button type="button" data-close aria-label="Close book browser" title="Close book browser" onClick={close}
            className={`${browserChoice} grid min-w-11 place-items-center`}>
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
      </div>
      {position.level.kind==="category"&&position.level.slug==="quran" ? <QuranSurahBrowser available={view.options.map(option=>option.level.slug)} current={location?.slug} onSelect={select}/> : position.level.kind === "book" ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1" aria-label="Chapters">
          {view.chapters.map(number => (
            <button key={number} type="button" data-choice={number} aria-label={`Chapter ${number}`}
              aria-current={position.level.kind === "book" && position.level.slug === location?.slug && location?.chapter === number ? "location" : undefined}
              className={browserChoice}
              onClick={() => position.level.kind === "book" && select(position.level.slug, number)}>{number}</button>
          ))}
        </div>
      ) : view.options.map(option => (
        <button key={option.level.slug} type="button" data-choice={option.level.slug}
          aria-current={(option.level.kind === "book" ? location?.slug === option.level.slug : "path" in option.level && option.level.path
            ? Boolean(currentTraditionPath && option.level.path.every((step, index) => step === currentTraditionPath[index]))
            : currentCategories.includes(option.level.slug) || currentCategories.some(category=>expansionReligionForCollection(category)?.id===option.level.slug)) ? "location" : undefined}
          className={`${browserChoice} flex w-full items-center justify-between gap-2 px-3 text-start`}
          onClick={() => move({ level: option.level })}>
          {option.label} <ChevronRight aria-hidden="true" className="size-4 shrink-0 rtl:rotate-180" />
        </button>
      ))}
    </div>
  );
}
