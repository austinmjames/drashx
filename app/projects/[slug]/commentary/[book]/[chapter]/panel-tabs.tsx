"use client";

import { useCallback, useRef, useSyncExternalStore, type KeyboardEvent } from "react";
import { segmentClass, segmentTrackClass } from "@/app/components/segment-class";

export type PanelTab = "commentary" | "research";
const tabs: readonly { id: PanelTab; label: string }[] = [{ id: "commentary", label: "Commentary" }, { id: "research", label: "Research" }];
const key = "drashx:reader-panel-tab", listeners = new Set<() => void>();
let chosen: PanelTab | undefined;
const read = (): PanelTab => { if (chosen) return chosen; try { return localStorage.getItem(key) === "research" ? "research" : "commentary"; } catch { return "commentary"; } };
const listen = (heard: () => void) => { listeners.add(heard); return () => { listeners.delete(heard); }; };

/** The tab used last on this device. */
export function usePanelTab(): [PanelTab, (tab: PanelTab) => void] {
  const tab = useSyncExternalStore(listen, read, () => "commentary" as const);
  return [tab, useCallback(next => { chosen = next; try { localStorage.setItem(key, next); } catch { /* Kept until the page closes. */ } listeners.forEach(tell => tell()); }, [])];
}

/** What the reader's side panel shows for the selected verse (AUS-295). */
export function PanelTabs({ id, tab, onChange }: { id: string; tab: PanelTab; onChange: (tab: PanelTab) => void }) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  function move(event: KeyboardEvent, index: number) {
    const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : event.key === "ArrowLeft" || event.key === "ArrowRight" ? 1 - index : -1;
    if (next < 0) return;
    event.preventDefault(); onChange(tabs[next].id); buttons.current[next]?.focus({ preventScroll: true });
  }
  return <div role="tablist" aria-label="Panel" className={`${segmentTrackClass} inline-flex max-w-full`}>{tabs.map(({ id: value, label }, index) =>
    <button key={value} ref={element => { buttons.current[index] = element; }} type="button" role="tab" id={`${id}-${value}-tab`} aria-controls={`${id}-${value}`} aria-selected={tab === value} tabIndex={tab === value ? 0 : -1}
      onClick={() => onChange(value)} onKeyDown={event => move(event, index)} className={segmentClass}><span className="truncate">{label}</span></button>)}</div>;
}
