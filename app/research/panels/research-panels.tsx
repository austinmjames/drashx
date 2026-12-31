"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { PageHeader } from "@/app/components/page-header";
import { StatusNotice } from "@/app/components/status-notice";
import { Switch } from "@/app/components/switch";
import type { ReaderNaming } from "@/lib/reader-names";
import { movePanels, panelsHref, type PanelId, type PanelLinks, type PanelState } from "@/lib/research-panels";
import { useReaderSelection } from "@/app/projects/[slug]/commentary/[book]/[chapter]/studio-shell";
import { Panel } from "./panel";

/** Two chapters, each scrolling in its own panel. The address keeps the pair. */
export function ResearchPanels({ start, startTexts, naming }: { start: PanelState; startTexts: Record<PanelId, string>; naming: ReaderNaming }) {
  const [state, send] = useReducer(movePanels, start);
  const { selected, select } = useReaderSelection();
  const [texts, setTexts] = useState(startTexts);
  // `found` is null when the lookup failed, which is not the same as finding nothing.
  const [answer, setAnswer] = useState<{ key: string; attempt: number; found: Record<PanelId, PanelLinks> | null } | null>(null);
  const [attempt, setAttempt] = useState(0), retried = useRef(false), status = useRef<HTMLParagraphElement>(null);
  // Scrolling caused by the page itself must not count as the reader moving a panel.
  const handRef = useRef<PanelId | null>(null);
  const { left, right, linked } = state, separate = left.slug !== right.slug;
  const key = linked && separate ? `${left.slug}/${left.chapter}/${right.slug}/${right.chapter}` : "";
  useEffect(() => {
    if (!key) return;
    const abort = new AbortController(), [a, chapterA, b, chapterB] = key.split("/");
    const load = (from: string, chapter: string, to: string) => fetch(`/api/research/panels?${new URLSearchParams({ from, chapter, to })}`, { signal: abort.signal }).then(response => { if (!response.ok) throw new Error("failed"); return response.json() as Promise<PanelLinks>; });
    Promise.all([load(a, chapterA, b), load(b, chapterB, a)]).then(([forLeft, forRight]) => { if (!abort.signal.aborted) setAnswer({ key, attempt, found: { left: forLeft, right: forRight } }); }, () => { if (!abort.signal.aborted) setAnswer({ key, attempt, found: null }); });
    return () => abort.abort();
  }, [key, attempt]);
  const href = panelsHref(state, texts);
  useEffect(() => { const wait = setTimeout(() => window.history.replaceState(window.history.state, "", href), 250); return () => clearTimeout(wait); }, [href]);

  const current = key && answer?.key === key ? answer : null, found = current?.found ?? null, failed = current?.found === null, any = found && Object.keys({ ...found.left, ...found.right }).length > 0;
  // The retry button goes away once it worked; keep the keyboard where it was.
  useEffect(() => {
    if (!found || !retried.current) return;
    retried.current = false;
    if (document.activeElement === document.body) status.current?.focus({ preventScroll: true });
  }, [found]);
  const panel = (id: PanelId) => <Panel id={id} place={state[id]} follow={state.moved !== id} text={texts[id]} naming={naming} links={found?.[id]} otherSlug={state[id === "left" ? "right" : "left"].slug} handRef={handRef} send={send} chosen={selected?.id} onVerse={select}
    onText={value => setTexts(current => ({ ...current, [id]: value }))} />;
  return <div className="@container grid min-w-0 gap-2 px-2 sm:px-6">
    <div>
      <PageHeader title="Two passages" back={{ href: "/research/resources", label: "Back to Resources" }} actions={<Switch label="Move together" checked={linked} onChange={value => send({ type: "link", linked: value })} />} />
      <p ref={status} role="status" tabIndex={-1} className="min-h-4 text-xs text-fg-secondary outline-none">{key && !current ? "Finding matches…" : found ? any ? "Press the arrows beside a verse to open its match." : "No matches listed between these chapters." : ""}</p>
      {failed && <StatusNotice tone="error" retrying={current?.attempt !== attempt} retry={() => { retried.current = true; setAttempt(value => value + 1); }}>Matches could not be loaded.</StatusNotice>}
    </div>
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 @min-[40rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">{panel("left")}{panel("right")}</div>
  </div>;
}
