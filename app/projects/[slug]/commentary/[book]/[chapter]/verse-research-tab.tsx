"use client";

import { ExternalLink, MapPin } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { DisclosureSummary } from "@/app/components/disclosure-summary";
import { GuardedWorkspaceLink } from "@/app/components/guarded-workspace-link";
import { Skeleton } from "@/app/components/skeleton";
import { StatusNotice } from "@/app/components/status-notice";
import { spanLabel } from "@/lib/related-passages";
import { entityHref } from "@/lib/research-entities";
import { verseReaderHref } from "@/lib/verse-link";
import { passageKinds, verseResearchHref, type VerseResearch } from "@/lib/verse-research";

type Verse = { book: string; chapter: number; verse: number; title: string };
const kept = new Map<string, VerseResearch>(), requests = new Map<string, Promise<VerseResearch>>();
/** Verses already looked up show again at once. */
function load(href: string): Promise<VerseResearch> {
  const open = requests.get(href) ?? fetch(href).then(async response => {
    if (!response.ok) throw new Error("unavailable");
    const found = await response.json() as VerseResearch;
    kept.set(href, found);
    return found;
  }).finally(() => requests.delete(href));
  requests.set(href, open);
  return open;
}
const link = "underline underline-offset-4 wrap-anywhere focus-visible:outline-2 focus-visible:outline-focus-ring", note = "text-xs text-fg-secondary";

/** Published research about the selected verse, beside the text (AUS-295). Rows open in place, so the reader keeps their verse. */
export function VerseResearchTab({ passage, onLeave }: { passage: Verse | null; onLeave?: () => void }) {
  const href = passage && verseResearchHref(passage.book, passage.chapter, passage.verse);
  const [loaded, setLoaded] = useState<{ href: string; found?: VerseResearch } | null>(null), [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!href || kept.has(href)) return;
    let left = false;
    load(href).then(found => { if (!left) setLoaded({ href, found }); }, () => { if (!left) setLoaded({ href }); });
    return () => { left = true; };
  }, [href, attempt]);
  if (!passage || !href) return <p className="text-sm text-fg-secondary">Select a verse to see research.</p>;
  const current = loaded?.href === href ? loaded : null, found = current?.found ?? kept.get(href);
  const heading = <h3 className="font-display text-base font-semibold">{passage.title} {passage.chapter}:{passage.verse}</h3>;
  if (!found) return <div className="grid min-w-0 gap-3" aria-busy={!current}>{heading}{current
    ? <StatusNotice tone="error" retry={() => { setLoaded(null); setAttempt(count => count + 1); }}>Research could not be loaded.</StatusNotice>
    : <><Skeleton className="h-11 w-full" /><Skeleton className="h-11 w-full" /><Skeleton className="h-11 w-full" /></>}</div>;
  const { entities, events, passages } = found;
  return <div key={href} className="grid min-w-0 gap-4">
    {heading}
    {!entities.length && !events.length && !passages.length && <p role="status" className="text-sm text-fg-secondary">Nothing is listed for this verse yet.</p>}
    {entities.length > 0 && <Section title="People and places">{entities.map(entity => <Row key={entity.id} title={entity.name} note={entity.kind === "person" ? "Person" : "Place"}>
      {entity.description && <p>{entity.description}</p>}
      <p className="flex flex-wrap items-center gap-x-2"><GuardedWorkspaceLink prefetch={false} href={entityHref(entity.id)} onNavigate={onLeave} className={`${link} inline-flex min-h-11 items-center`}>All verses and sources</GuardedWorkspaceLink>
        {entity.located && <GuardedWorkspaceLink prefetch={false} href={`/research/maps?place=${entity.id.replace(":", "-")}`} onNavigate={onLeave} aria-label={`Show ${entity.name} on the map`} title="Show on the map" className={actionButtonClass("quiet", true)}><MapPin aria-hidden="true" strokeWidth={1.5} className="size-5" /></GuardedWorkspaceLink>}</p>
    </Row>)}</Section>}
    {events.length > 0 && <Section title="Timeline">{events.map(event => <Row key={event.id} title={event.title} note={[event.date, event.basis, event.here ? "" : "This chapter"].filter(Boolean).join(" · ")}>
      <p>{event.text}</p>
      {event.sources.length > 0 && <ul aria-label="Sources" className={note}>{event.sources.map(source => <li key={source.url + source.label}><a href={source.url} target="_blank" rel="noreferrer" className={`${link} inline-flex min-h-11 items-center gap-1`}>{source.label}<ExternalLink aria-hidden="true" className="size-3 shrink-0" /></a></li>)}</ul>}
    </Row>)}</Section>}
    {passages.length > 0 && <Section title="Related passages">{passages.map((at, index) => <Row key={index} title={spanLabel({ ...at, osis: at.slug }, at.title)} note={passageKinds[at.kind]}>
      <p>{at.text}{at.more && "…"}</p>
      <GuardedWorkspaceLink prefetch={false} href={verseReaderHref(at.slug, at.chapter, at.verse, at.endChapter === at.chapter ? at.endVerse : undefined)} onNavigate={onLeave} className={`${link} inline-flex min-h-11 items-center`}>Open passage</GuardedWorkspaceLink>
    </Row>)}</Section>}
    {(entities.length > 0 || passages.length > 0) && <p className={note}>
      {entities.length > 0 && <>People and places: <a className={link} href="https://github.com/STEPBible/STEPBible-Data" target="_blank" rel="noreferrer">STEPBible.org</a> (CC BY). </>}
      {passages.length > 0 && <>Passages: <a className={link} href="https://www.openbible.info/labs/cross-references/" target="_blank" rel="noreferrer">OpenBible.info</a> (CC BY), World English Bible notes and Robertson’s 1922 harmony. They are study links, not proof that one text depends on another.</>}
    </p>}
  </div>;
}
function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section aria-label={title} className="grid min-w-0 gap-1"><h4 className="text-sm font-medium text-fg-secondary">{title}</h4><div className="min-w-0 divide-y divide-border-subtle">{children}</div></section>;
}
function Row({ title, note: about, children }: { title: string; note: string; children: ReactNode }) {
  return <details className="min-w-0"><DisclosureSummary><span className="grid min-w-0 py-1"><span className="font-medium wrap-anywhere">{title}</span><span className={`${note} font-normal wrap-anywhere`}>{about}</span></span></DisclosureSummary><div className="grid min-w-0 gap-1 pb-2 text-sm leading-6 wrap-anywhere">{children}</div></details>;
}
