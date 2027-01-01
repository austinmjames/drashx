"use client";

import { CalendarRange, ExternalLink, MapPin } from "lucide-react";
import type { ReactNode } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { DisclosureSummary } from "@/app/components/disclosure-summary";
import { GuardedWorkspaceLink } from "@/app/components/guarded-workspace-link";
import { Skeleton } from "@/app/components/skeleton";
import { StatusNotice } from "@/app/components/status-notice";
import { useKeptFetch } from "@/lib/kept-fetch";
import { spanLabel } from "@/lib/related-passages";
import { entityHref } from "@/lib/research-entities";
import { verseReaderHref } from "@/lib/verse-link";
import { passageKinds, passageSources, verseResearchHref, type VerseResearch } from "@/lib/verse-research";
import type { RelatedCollection } from "@/lib/related-passage-collection";
import { ResearchHeading, useResearchKinds, useResearchScope, type ResearchKind } from "./research-filter";
import type { Study } from "./study-view";

type Verse = { book: string; chapter: number; verse: number; title: string };
const link = "underline underline-offset-4 wrap-anywhere focus-visible:outline-2 focus-visible:outline-focus-ring", note = "text-xs text-fg-secondary";

/** Published research about the selected verse, beside the text (AUS-295). Rows open in place, so the reader keeps their verse. */
export function VerseResearchTab({ passage, collection, onLeave, onStudy }: { passage: Verse | null; /** The scriptures of the reader’s own religion (AUS-301). Without one, those of the open text. */ collection?: RelatedCollection; onLeave?: () => void; /** Opens the map or timeline over the text (AUS-298). */ onStudy: (study: Study) => void }) {
  const { scope, others } = useResearchScope(collection), href = passage && verseResearchHref(passage.book, passage.chapter, passage.verse, scope), [kinds, setKinds] = useResearchKinds();
  const { found, failed, retry } = useKeptFetch<VerseResearch>(href);
  if (!passage || !href) return <p className="text-sm text-fg-secondary">Select a verse to see research.</p>;
  const heading = <ResearchHeading title={`${passage.title} ${passage.chapter}:${passage.verse}`} value={kinds} others={others} onChange={setKinds} />, shows = (kind: ResearchKind) => !kinds.length || kinds.includes(kind);
  if (!found) return <div className="grid min-w-0 gap-3" aria-busy={!failed}>{heading}{failed
    ? <StatusNotice tone="error" retry={retry}>Research could not be loaded.</StatusNotice>
    : <><Skeleton className="h-11 w-full" /><Skeleton className="h-11 w-full" /><Skeleton className="h-11 w-full" /></>}</div>;
  const entities = found.entities.filter(entity => shows(entity.kind)), events = shows("event") ? found.events : [], passages = shows("passage") ? found.passages : [];
  const people = shows("person"), places = shows("place");
  return <div className="grid min-w-0 gap-3">
    {heading}
    <div key={href} className="grid min-w-0 gap-4">
    {!entities.length && !events.length && !passages.length && <p role="status" className="text-sm text-fg-secondary">{found.entities.length || found.events.length || found.passages.length ? "Nothing of this kind is listed for this verse." : "Nothing is listed for this verse yet."}</p>}
    {entities.length > 0 && <Section title={people && places ? "People and places" : people ? "People" : "Places"}>{entities.map(entity => <Row key={entity.id} title={entity.name} note={entity.kind === "person" ? "Person" : "Place"}>
      {entity.description && <p>{entity.description}</p>}
      <p className="flex flex-wrap items-center gap-x-2"><GuardedWorkspaceLink prefetch={false} href={entityHref(entity.id)} onNavigate={onLeave} className={`${link} inline-flex min-h-11 items-center`}>All verses and sources</GuardedWorkspaceLink>
        {entity.located && <button type="button" onClick={() => onStudy({ kind: "map", id: entity.id })} aria-label={`Show ${entity.name} on the map`} title="Show on the map" className={actionButtonClass("quiet", true)}><MapPin aria-hidden="true" strokeWidth={1.5} className="size-5" /></button>}</p>
    </Row>)}</Section>}
    {events.length > 0 && <Section title="Timeline">{events.map(event => <Row key={event.id} title={event.title} note={[event.date, event.basis, event.here ? "" : "This chapter"].filter(Boolean).join(" · ")}>
      <p>{event.text}</p>
      {event.dated && <button type="button" onClick={() => onStudy({ kind: "timeline", id: event.id })} aria-label={`Show ${event.title} on the timeline`} title="Show on the timeline" className={`${actionButtonClass("quiet", true)} -ms-3 justify-self-start`}><CalendarRange aria-hidden="true" strokeWidth={1.5} className="size-5" /></button>}
      {event.sources.length > 0 && <ul aria-label="Sources" className={note}>{event.sources.map(source => <li key={source.url + source.label}><a href={source.url} target="_blank" rel="noreferrer" className={`${link} inline-flex min-h-11 items-center gap-1`}>{source.label}<ExternalLink aria-hidden="true" className="size-3 shrink-0" /></a></li>)}</ul>}
    </Row>)}</Section>}
    {passages.length > 0 && <Section title="Related passages">{passages.map((at, index) => <Row key={index} title={spanLabel({ ...at, osis: at.slug }, at.title)} note={passageKinds[at.kind]}>
      <p>{at.text}{at.more && "…"}</p>
      <GuardedWorkspaceLink prefetch={false} href={verseReaderHref(at.slug, at.chapter, at.verse, at.endChapter === at.chapter ? at.endVerse : undefined)} onNavigate={onLeave} className={`${link} inline-flex min-h-11 items-center`}>Open passage</GuardedWorkspaceLink>
      <p className={note}><a href={passageSources[at.kind].url} target="_blank" rel="noreferrer" className={`${link} inline-flex min-h-11 items-center gap-1`}>{passageSources[at.kind].label}<ExternalLink aria-hidden="true" className="size-3 shrink-0" /></a></p>
    </Row>)}</Section>}
    </div>
  </div>;
}
function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section aria-label={title} className="grid min-w-0 gap-1"><h4 className="text-sm font-medium text-fg-secondary">{title}</h4><div className="min-w-0 divide-y divide-border-subtle">{children}</div></section>;
}
function Row({ title, note: about, children }: { title: string; note: string; children: ReactNode }) {
  return <details className="min-w-0"><DisclosureSummary><span className="grid min-w-0 py-1"><span className="font-medium wrap-anywhere">{title}</span><span className={`${note} font-normal wrap-anywhere`}>{about}</span></span></DisclosureSummary><div className="grid min-w-0 gap-1 pb-2 text-sm leading-6 wrap-anywhere">{children}</div></details>;
}
