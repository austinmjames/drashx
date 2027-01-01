"use client";

import { ExternalLink, Maximize2, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { onDemand } from "@/app/components/on-demand";
import { SelectMenu } from "@/app/components/select-menu";
import { Skeleton } from "@/app/components/skeleton";
import { StatusNotice } from "@/app/components/status-notice";
import { useKeptFetch } from "@/lib/kept-fetch";
import type { ReaderNaming } from "@/lib/reader-names";
import type { RelatedCollection } from "@/lib/related-passage-collection";
import { relatedPassagesHref } from "@/lib/related-passages";
import { chapterPlacesHref, verseResearchHref, type ChapterPlaces, type VerseResearch } from "@/lib/verse-research";
import type { MiddleKind } from "./panel-tabs";
import { useResearchScope } from "./research-filter";
import type { SecondPassageProps } from "./second-passage";
import { studyMap, studyTimeline, type Study, type StudyLink } from "./study-view";
import type { ReaderSelection } from "./studio-shell";
import { VerseResearchTab } from "./verse-research-tab";
import { middleViews } from "./view-menu";

const second = onDemand<SecondPassageProps>(() => import("./second-passage").then(part => part.SecondPassage), "The second passage could not be loaded.");
const full = <Skeleton className="h-full w-full" />;

/** The pane between the text and the commentary (AUS-304). It follows the chosen verse, and a verse chosen in it becomes the chosen one. */
export function MiddlePane({ id, covered, kind, passage, collection, notes, naming, target, onKind, onStudy, onLarge, onVerse, onLink, onClose }: {
  id: string; /** The large view stands in its place; it waits as it was. */ covered: boolean; kind: MiddleKind; passage: ReaderSelection | null; collection?: RelatedCollection; /** The private notes, for those who keep them. */ notes?: ReactNode; naming: ReaderNaming;
  /** The place or event asked for in Research. */ target: Study | null; onKind: (kind: MiddleKind) => void; onStudy: (study: Study) => void; /** Shows the map or timeline over the text. */ onLarge: (study: Study) => void; onVerse: (passage: ReaderSelection) => void; /** Verses that belong to the place or event opened here. */ onLink: (link: StudyLink | null) => void; onClose: () => void;
}) {
  const label = middleViews.find(one => one.kind === kind)!.label, [here, setHere] = useState<Study | null>(null), tall = kind === "map" || kind === "timeline" || kind === "passage";
  // A verse named on the map or timeline is also brought into view in the text.
  const sibling = (verse: number) => {
    if (!passage) return;
    const at = passage.id.slice(0, passage.id.lastIndexOf(".") + 1) + verse, card = document.getElementById(at), box = card?.getBoundingClientRect();
    onVerse({ ...passage, id: at, verse });
    // After the panes have settled, which holds the text still.
    if (box && (box.top < 130 || box.bottom > innerHeight)) requestAnimationFrame(() => card?.scrollIntoView({ block: "center" }));
  };
  const choose = <p className="text-sm text-fg-secondary">Select a verse first.</p>;
  const large = here?.kind === kind ? here : null;
  return <aside hidden={covered} aria-label={`Middle pane: ${label}`} data-middle-pane={kind} className={`hidden min-w-0 grid-rows-[auto_minmax(0,1fr)] gap-2 self-start rounded-3xl bg-md-surface-container p-3 md:sticky md:top-[calc(var(--site-header-height,5rem)+1rem)] ${covered ? "" : "md:grid"} lg:p-4 ${tall ? "md:h-[calc(100dvh-var(--site-header-height,5rem)-2rem)]" : "md:max-h-[calc(100dvh-var(--site-header-height,5rem)-2rem)]"}`}>
    <div className="flex min-w-0 items-center justify-between gap-2 border-b border-border-subtle pb-2">
      <h2 className="sr-only">{label}</h2>
      <div className="min-w-0"><SelectMenu quiet oneLine label="Middle pane" value={kind} onChange={onKind} options={middleViews.filter(one => notes || one.kind !== "notes").map(one => ({ value: one.kind, label: one.label }))} /></div>
      {large && <button type="button" aria-label={`Enlarge ${label.toLowerCase()}`} title={`Enlarge ${label.toLowerCase()}`} onClick={() => onLarge(large)} className={`${actionButtonClass("quiet", true)} ms-auto`}><Maximize2 aria-hidden="true" strokeWidth={1.5} className="size-5" /></button>}
      <button type="button" aria-label="Close middle pane" title="Close middle pane" onClick={onClose} className={actionButtonClass("quiet", true)}><X aria-hidden="true" strokeWidth={1.5} className="size-5" /></button>
    </div>
    <div id={id} className={`min-h-0 min-w-0 ${tall ? "" : "dx-scroll overflow-y-auto overscroll-contain"}`}>
      {kind === "research" ? <VerseResearchTab passage={passage} collection={collection} onStudy={onStudy} />
        : kind === "notes" ? notes
        : kind === "map" ? passage ? <MapPart passage={passage} target={target?.kind === "map" ? target.id : null} show={sibling} onLink={onLink} onHere={setHere} /> : choose
        : kind === "timeline" ? passage ? <TimelinePart passage={passage} collection={collection} target={target?.kind === "timeline" ? target.id : null} show={sibling} onLink={onLink} onHere={setHere} /> : choose
        : kind === "passage" ? <second.Part naming={naming} start={passage} chosen={passage?.id} onVerse={onVerse} fallback={full} />
        : <ResourceLinks passage={passage} />}
    </div>
  </aside>;
}
type PartProps = { passage: ReaderSelection; target: string | null; show: (verse: number) => void; onLink: (link: StudyLink | null) => void; onHere: (study: Study | null) => void };
function MapPart({ passage, target, show, onLink, onHere }: PartProps) {
  const { found, failed, retry } = useKeptFetch<ChapterPlaces>(chapterPlacesHref(passage.book, passage.chapter));
  if (!found) return failed ? <StatusNotice tone="error" retry={retry}>The map could not be loaded.</StatusNotice> : full;
  if (!found.places.length) return <p className="text-sm text-fg-secondary">No places are mapped for this chapter.</p>;
  return <studyMap.Part key={`${passage.book}/${passage.chapter}`} beside id={target ?? found.places.find(place => place.verses.includes(passage.verse))?.id ?? ""} passage={passage} shown={passage.verse} show={show} onLink={onLink} onHere={onHere} fallback={full} />;
}
function TimelinePart({ passage, collection, target, show, onLink, onHere }: PartProps & { collection?: RelatedCollection }) {
  const { scope } = useResearchScope(collection), { found, failed, retry } = useKeptFetch<VerseResearch>(target ? null : verseResearchHref(passage.book, passage.chapter, passage.verse, scope));
  const [last, setLast] = useState<string | undefined>(undefined);
  const dated = found?.events.filter(event => event.dated) ?? [], next = target ?? (dated.find(event => event.here) ?? dated[0])?.id;
  if (next && next !== last) setLast(next);
  // While the next verse loads, the timeline stays as it is.
  if (!target && !found && (failed || !last)) return failed ? <StatusNotice tone="error" retry={retry}>The timeline could not be loaded.</StatusNotice> : full;
  const id = next ?? (found ? undefined : last);
  if (!id) return <p className="text-sm text-fg-secondary">No dated events are listed for this chapter.</p>;
  return <studyTimeline.Part key={`${passage.book}/${passage.chapter}`} beside id={id} passage={passage} collection={collection} shown={passage.verse} show={show} onLink={onLink} onHere={onHere} fallback={full} />;
}
/** Other tools for the chosen verse. They open in a new tab, so the text and any writing stay here. */
function ResourceLinks({ passage }: { passage: ReaderSelection | null }) {
  const at = passage ? `${passage.book} ${passage.chapter}:${passage.verse}` : "", links = [
    { label: "Related passages", href: at ? relatedPassagesHref(at) : "/research/passages" }, { label: "Compare translations", href: `/research/translations${at ? `?at=${encodeURIComponent(at)}` : ""}` },
    { label: "Topics", href: "/research/topics" }, { label: "Encyclopedia", href: "/research/people-places" }, { label: "Strong’s concordance", href: "/search/concordance" },
  ];
  return <ul className="grid min-w-0">{links.map(link => <li key={link.label}><a href={link.href} target="_blank" className="flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-2 text-sm hover:bg-md-surface-high focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring"><span className="min-w-0 flex-1">{link.label}</span><ExternalLink aria-hidden="true" strokeWidth={1.5} className="size-4 shrink-0 text-fg-secondary" /><span className="sr-only">Opens in a new tab</span></a></li>)}</ul>;
}
