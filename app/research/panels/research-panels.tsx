"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { PageHeader } from "@/app/components/page-header";
import { Switch } from "@/app/components/switch";
import type { ReaderNaming } from "@/lib/reader-names";
import { movePanels, panelsHref, type PanelId, type PanelLinks, type PanelState } from "@/lib/research-panels";
import { Panel } from "./panel";

/** Two chapters, each scrolling in its own panel. The address keeps the pair. */
export function ResearchPanels({ start, startTexts, naming }: { start: PanelState; startTexts: Record<PanelId, string>; naming: ReaderNaming }) {
  const [state, send] = useReducer(movePanels, start);
  const [texts, setTexts] = useState(startTexts);
  const [links, setLinks] = useState<{ key: string; left: PanelLinks; right: PanelLinks } | null>(null);
  // Scrolling caused by the page itself must not count as the reader moving a panel.
  const handRef = useRef<PanelId | null>(null);
  const { left, right, linked } = state, separate = left.slug !== right.slug;
  const key = linked && separate ? `${left.slug}/${left.chapter}/${right.slug}/${right.chapter}` : "";
  useEffect(() => {
    if (!key) return;
    const abort = new AbortController(), [a, chapterA, b, chapterB] = key.split("/");
    const load = (from: string, chapter: string, to: string) => fetch(`/api/research/panels?${new URLSearchParams({ from, chapter, to })}`, { signal: abort.signal }).then(response => response.ok ? response.json() as Promise<PanelLinks> : {});
    Promise.all([load(a, chapterA, b), load(b, chapterB, a)]).then(([forLeft, forRight]) => { if (!abort.signal.aborted) setLinks({ key, left: forLeft, right: forRight }); }, () => { if (!abort.signal.aborted) setLinks({ key, left: {}, right: {} }); });
    return () => abort.abort();
  }, [key]);
  const href = panelsHref(state, texts);
  useEffect(() => { const wait = setTimeout(() => window.history.replaceState(window.history.state, "", href), 250); return () => clearTimeout(wait); }, [href]);

  const found = key && links?.key === key ? links : null, any = found && Object.keys({ ...found.left, ...found.right }).length > 0;
  const panel = (id: PanelId) => <Panel id={id} place={state[id]} follow={state.moved !== id} text={texts[id]} naming={naming} links={found?.[id]} otherSlug={state[id === "left" ? "right" : "left"].slug} handRef={handRef} send={send}
    onText={value => setTexts(current => ({ ...current, [id]: value }))} />;
  return <div className="grid min-w-0 gap-2">
    <div>
      <PageHeader title="Two passages" back={{ href: "/research/resources", label: "Back to Resources" }} actions={<Switch label="Move together" checked={linked} onChange={value => send({ type: "link", linked: value })} />} />
      <p role="status" className="text-xs text-fg-secondary">{found ? any ? "Tap an underlined verse number to open its match." : "No matches listed between these chapters." : ""}</p>
    </div>
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">{panel("left")}{panel("right")}</div>
  </div>;
}
