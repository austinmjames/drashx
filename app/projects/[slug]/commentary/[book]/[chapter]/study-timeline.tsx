"use client";

import { ExternalLink } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { StatusLine } from "@/app/components/status-line";
import { DisclosureSummary } from "@/app/components/disclosure-summary";
import { Skeleton } from "@/app/components/skeleton";
import { StatusNotice } from "@/app/components/status-notice";
import { keptFetch, useKeptFetch } from "@/lib/kept-fetch";
import { eventsAroundHref, type EventsAround } from "@/lib/verse-research";
import { useResearchScope } from "./research-filter";
import { StudyVerses, useStudyHere, useStudyLink, type StudyPart } from "./study-view";

/** What happened before and after one event (AUS-298). */
export function StudyTimeline(props: StudyPart) {
  const [anchor, setAnchor] = useState(props.id), [more, setMore] = useState<EventsAround | null>(null), { scope } = useResearchScope(props.collection);
  const { found, failed, retry } = useKeptFetch<EventsAround>(eventsAroundHref(anchor, "both", scope)), line = more ?? found;
  // Beside the text, another verse moves within the events already here; only a far one loads its own.
  if (anchor !== props.id && line && !line.events.some(event => event.id === props.id)) { setAnchor(props.id); setMore(null); }
  if (!line) return failed ? <StatusNotice tone="error" retry={retry}>The timeline could not be loaded.</StatusNotice> : <Skeleton className="h-full w-full" />;
  return <Events key={anchor} {...props} collection={scope} line={line} setLine={setMore} />;
}
function Events({ id, passage, collection, shown, show, beside, onLink, onHere, line, setLine }: StudyPart & { line: EventsAround; setLine: (line: EventsAround) => void }) {
  const [opened, setOpened] = useState<string | null>(null), [busy, setBusy] = useState(false), [failed, setFailed] = useState<"before" | "after" | null>(null), box = useRef<HTMLDivElement>(null), here = useRef<HTMLLIElement>(null), added = useRef(0);
  const start = passage.id.slice(0, passage.id.lastIndexOf(".") + 1);
  const cited = (refs: readonly string[]) => [...new Set(refs.flatMap(ref => ref.startsWith(start) ? [Number(ref.slice(start.length))] : []))].sort((a, b) => a - b);
  const open = line.events.find(event => event.id === opened);
  useStudyHere("timeline", opened ?? id, onHere);
  useStudyLink(beside && open ? { name: open.title, verses: cited(open.refs) } : null, onLink);
  useLayoutEffect(() => { if (box.current && here.current) box.current.scrollTop = here.current.offsetTop - box.current.clientHeight / 4; }, [id]);
  // Earlier events arrive above; what was being read stays put.
  useLayoutEffect(() => { if (box.current && added.current) { box.current.scrollTop += box.current.scrollHeight - added.current; added.current = 0; } }, [line]);
  async function more(side: "before" | "after") {
    setBusy(true); setFailed(null);
    try {
      const next = await keptFetch<EventsAround>(eventsAroundHref(line.events.at(side === "before" ? 0 : -1)!.id, side, collection));
      if (side === "before") added.current = box.current?.scrollHeight ?? 0;
      setLine(side === "before" ? { events: [...next.events, ...line.events], earlier: next.earlier, later: line.later } : { events: [...line.events, ...next.events], earlier: line.earlier, later: next.later });
    } catch { setFailed(side); } finally { setBusy(false); }
  }
  const button = (side: "before" | "after", label: string) => <button type="button" aria-disabled={busy} onClick={() => { if (!busy) void more(side); }} className={`${actionButtonClass("quiet")} justify-self-start`}>{label}</button>;
  const problem = (side: "before" | "after") => failed === side && <StatusLine error>These events could not be loaded. Try again.</StatusLine>;
  return <div ref={box} tabIndex={0} aria-label="Events by date" role="group" className="dx-scroll relative grid h-full min-w-0 content-start gap-1 overflow-y-auto overscroll-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring">
    {line.earlier && button("before", "Show earlier events")}{problem("before")}
    <ol className="grid min-w-0 divide-y divide-border-subtle">{line.events.map(event => {
      const verses = cited(event.refs), current = event.id === id, named = verses.includes(shown);
      return <li key={event.id} ref={current ? here : undefined} aria-current={current || undefined} className={`min-w-0 px-2 ${named ? "rounded-2xl bg-highlight-selection" : current ? "rounded-2xl bg-md-surface-container" : ""}`}>
        <details open={current || undefined} className="min-w-0" onClick={click => { if (click.target instanceof Element && click.target.closest("summary")) setOpened(click.currentTarget.open ? null : event.id); }} onToggle={toggled => { if (!beside && toggled.currentTarget.open && verses.length && !verses.includes(shown)) show(verses[0]); }}>
          <DisclosureSummary><span className="grid min-w-0 py-1"><span className="text-xs font-normal text-fg-secondary wrap-anywhere">{[event.date, event.basis, named ? "This verse" : verses.length && !current ? "This chapter" : ""].filter(Boolean).join(" · ")}</span><span className="font-medium wrap-anywhere">{event.title}</span></span></DisclosureSummary>
          <div className="grid min-w-0 gap-1 pb-2 text-sm leading-6 wrap-anywhere"><p>{event.text}</p>
            <StudyVerses chapter={passage.chapter} verses={verses} shown={shown} show={show} />
            {event.sources.length > 0 && <ul aria-label="Sources" className="text-xs text-fg-secondary">{event.sources.map(source => <li key={source.url + source.label}><a href={source.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring">{source.label}<ExternalLink aria-hidden="true" className="size-3 shrink-0" /></a></li>)}</ul>}
          </div>
        </details>
      </li>;
    })}</ol>
    {line.later && button("after", "Show later events")}{problem("after")}
  </div>;
}
