"use client";

import { useReducer, useRef, useState } from "react";
import { Panel } from "@/app/research/panels/panel";
import type { ReaderNaming } from "@/lib/reader-names";
import { movePanels, type PanelId, type PanelPlace } from "@/lib/research-panels";
import type { ReaderSelection } from "./studio-shell";

export type SecondPassageProps = { naming: ReaderNaming; start: ReaderSelection | null; chosen?: string; onVerse: (passage: ReaderSelection) => void };
/** Held for the visit, so another middle view or chapter does not lose the place. */
let last: { place: PanelPlace; text: string } | null = null;

/** Another passage beside the text (AUS-304). It scrolls on its own, and its verses open the same commentary panel. */
export function SecondPassage({ naming, start, chosen, onVerse }: SecondPassageProps) {
  const [opening] = useState(() => { const place = last?.place ?? { slug: start?.book ?? "genesis", chapter: start?.chapter ?? 1, verse: start?.verse ?? null }; return { linked: false, left: place, right: place, moved: null }; });
  const [state, send] = useReducer((now: typeof opening & { moved: PanelId | null }, event: Parameters<typeof movePanels>[1]) => {
    const next = movePanels(now, event) as typeof now;
    last = { place: next.right, text: last?.text ?? "both" };
    return next;
  }, opening), [text, setText] = useState(last?.text ?? "both"), hand = useRef<PanelId | null>(null);
  return <Panel id="right" fill place={state.right} follow={state.moved !== "right"} text={text} naming={naming} otherSlug={state.right.slug} handRef={hand} send={send} chosen={chosen} onVerse={onVerse}
    onText={next => { last = { place: state.right, text: next }; setText(next); }} />;
}
