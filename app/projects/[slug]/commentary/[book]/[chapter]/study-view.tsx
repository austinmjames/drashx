"use client";

import { ExternalLink, Map as MapIcon, CalendarRange } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { actionButtonClass } from "@/app/components/action-button";
import { GuardedWorkspaceLink } from "@/app/components/guarded-workspace-link";
import { onDemand } from "@/app/components/on-demand";
import { PageBackChevron, pageBackControlClass } from "@/app/components/page-back-link";
import { Skeleton } from "@/app/components/skeleton";
import type { RelatedCollection } from "@/lib/related-passage-collection";

/** The map or the timeline in the reader's main pane (AUS-298), opened on one place or event. */
export type Study = { kind: "map" | "timeline"; id: string };
export type StudyVerse = { id: string; book: string; chapter: number; verse: number; title: string };
/** The verses of this chapter that belong to a place or event the reader opened. */
export type StudyLink = { name: string; verses: readonly number[] };
export type StudyPart = { /** Marks those verses in the text beside it. */ onLink?: (link: StudyLink | null) => void; /** Says what is open here, to show it larger. */ onHere?: (study: Study | null) => void; id: string; passage: StudyVerse; /** The scriptures of the reader’s own religion. */ collection?: RelatedCollection; /** In the pane beside the text, where `show` chooses the verse itself, so only a press on a verse calls it. */ beside?: boolean; /** The verse under the map or timeline. */ shown: number; show: (verse: number) => void };
export const studyMap = onDemand<StudyPart>(() => import("./study-map").then(part => part.StudyMap), "The map could not be loaded.");
export const studyTimeline = onDemand<StudyPart>(() => import("./study-timeline").then(part => part.StudyTimeline), "The timeline could not be loaded.");

type Line = { lang: string; dir: string; className: string; text: string };
/** A verse as the reader shows it now: their layout, their edition, the project's own translation. */
function verseLines(id: string): Line[] {
  const card = document.getElementById(id);
  return [...card?.querySelectorAll<HTMLElement>(".scripture-he,.scripture-grc,.scripture-ar,.scripture-en") ?? []].flatMap(line => {
    const text = line.textContent?.trim(), script = [...line.classList].find(name => name.startsWith("scripture-"));
    return text && script && !line.closest("[data-studio-expanded-editor],form") ? [{ lang: line.lang, dir: line.dir, className: script, text }] : [];
  });
}

/** Covers the text without unmounting or moving it, so closing shows the reader exactly as it was. */
export function StudyView({ study, passage, collection, sheet = false, dock, onClose }: { study: Study; passage: StudyVerse; collection?: RelatedCollection; /** Inside the phone sheet, which has its own way back. */ sheet?: boolean; /** Where the verse stands beside the map or timeline. */ dock?: HTMLElement | null; onClose: () => void }) {
  const frame = useRef<HTMLDivElement>(null), heading = useRef<HTMLHeadingElement>(null), leave = useEffectEvent(onClose);
  const base = passage.id.slice(0, passage.id.lastIndexOf(".") + 1), [shown, setShown] = useState(passage.verse), [lines, setLines] = useState<Line[]>(() => verseLines(passage.id));
  const show = (verse: number) => { setShown(verse); setLines(verseLines(base + verse)); };
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    if (sheet) return;
    // At the top of the page this starts lower and would end below the window; near the end of a chapter the text would pull it under the header.
    const box = frame.current?.getBoundingClientRect(), top = frame.current ? parseFloat(getComputedStyle(frame.current).top) : 0;
    if (box && Math.abs(box.top - top) > 1) window.scrollBy({ top: box.top - top, behavior: "instant" });
    // An open menu or dialog closes first.
    const key = (event: KeyboardEvent) => { if (event.key === "Escape" && !event.defaultPrevented && !document.querySelector(":popover-open,dialog[open]")) leave(); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [sheet]);
  const excerpt = <section aria-label="Verse" aria-live="polite" className={`dx-scroll grid gap-1 overflow-y-auto overscroll-contain rounded-2xl bg-highlight-selection p-3 ${sheet ? "max-h-[30%] shrink-0" : "max-h-[40dvh]"}`}>
    <div className="flex flex-wrap items-center gap-x-3"><h3 className="text-sm font-semibold">{passage.title} {passage.chapter}:{shown}</h3>
      {shown !== passage.verse && <button type="button" onClick={() => show(passage.verse)} className="inline-flex min-h-11 items-center text-sm text-md-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring">Back to {passage.chapter}:{passage.verse}</button>}</div>
    {lines.map((line, index) => <p key={index} lang={line.lang || undefined} dir={line.dir || undefined} className={`${line.className} wrap-anywhere`}>{line.text}</p>)}
  </section>;
  const map = study.kind === "map", Icon = map ? MapIcon : CalendarRange, name = map ? "Map" : "Timeline", Part = map ? studyMap.Part : studyTimeline.Part;
  return <div className={sheet ? "" : "absolute inset-0 z-10 min-h-[calc(100dvh-var(--site-header-height,5rem)-2rem)]"}>
    <div ref={frame} role="region" aria-label={`${name} view`} className={`flex min-w-0 flex-col gap-2 ${sheet ? "h-[calc(100dvh-6rem)]" : "sticky top-[calc(var(--site-header-height,5rem)+1rem)] h-[calc(100dvh-var(--site-header-height,5rem)-2rem)] bg-canvas max-xl:h-[calc(100dvh-var(--site-header-height,5rem)-6.25rem-env(safe-area-inset-bottom))] md:ps-3 lg:ps-6"}`}>
      <div className="flex shrink-0 items-center gap-1">
        {!sheet && <button type="button" aria-label="Back to the text" title="Back to the text" onClick={onClose} className={pageBackControlClass}><PageBackChevron /></button>}
        <h2 ref={heading} tabIndex={-1} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 font-display text-lg font-semibold outline-none"><Icon aria-hidden="true" strokeWidth={1.5} className="size-5 shrink-0" />{name}</h2>
        <GuardedWorkspaceLink prefetch={false} href={map && study.id ? `/research/maps?place=${study.id.replace(":", "-")}` : map ? "/research/maps" : "/research/timeline"} aria-label={map ? "Open the full map" : "Open the full timeline"} title={map ? "Open the full map" : "Open the full timeline"} className={actionButtonClass("quiet", true)}><ExternalLink aria-hidden="true" strokeWidth={1.5} className="size-5" /></GuardedWorkspaceLink>
      </div>
      <div className="min-h-0 min-w-0 flex-1"><Part key={study.kind + study.id} id={study.id} passage={passage} collection={collection} shown={shown} show={show} fallback={<Skeleton className="h-full w-full" />} /></div>
      {sheet ? excerpt : dock && createPortal(excerpt, dock)}
    </div>
  </div>;
}
/** Verses of this chapter that name a place or belong to an event; one press shows the text below. */
export function StudyVerses({ chapter, verses, shown, show }: { chapter: number; verses: readonly number[]; shown: number; show: (verse: number) => void }) {
  return verses.length > 0 && <div role="group" aria-label="Verses" className="flex flex-wrap gap-x-1">{verses.map(verse => <button key={verse} type="button" aria-pressed={shown === verse} onClick={() => show(verse)} className={studyChipClass}>{chapter}:{verse}</button>)}</div>;
}
/** Tells the text which verses belong to what was opened, and takes it back when that closes. */
export function useStudyLink(link: StudyLink | null, onLink: StudyPart["onLink"]) {
  const tell = useEffectEvent((next: StudyLink | null) => onLink?.(next)), key = link ? `${link.name}/${link.verses.join()}` : "";
  const send = useEffectEvent(() => tell(link));
  useEffect(() => { if (!key) return; send(); return () => tell(null); }, [key]);
}
/** Says which place or event is open, until this closes. */
export function useStudyHere(kind: Study["kind"], id: string, onHere: StudyPart["onHere"]) {
  const tell = useEffectEvent((next: Study | null) => onHere?.(next));
  useEffect(() => { tell({ kind, id }); return () => tell(null); }, [kind, id]);
}
/** A 32px pill in a 44px target; gray when chosen. */
export const studyChipClass = "relative isolate inline-flex min-h-11 min-w-11 items-center justify-center px-3 text-sm before:absolute before:inset-x-0 before:inset-y-1.5 before:-z-10 before:rounded-full before:bg-md-surface-container before:content-[''] hover:before:bg-md-surface-high aria-pressed:font-semibold aria-pressed:before:bg-fg-primary/15 focus-visible:outline-none focus-visible:before:outline-2 focus-visible:before:outline-focus-ring";
