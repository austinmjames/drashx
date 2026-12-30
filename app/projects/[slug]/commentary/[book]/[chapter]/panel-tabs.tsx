"use client";

import { useCallback, useRef, useSyncExternalStore, type KeyboardEvent } from "react";
import { Compass, MessageSquare, NotebookPen, type LucideIcon } from "lucide-react";
import { segmentClass, segmentTrackClass } from "@/app/components/segment-class";

export type PanelTab = "commentary" | "research" | "notes";
const tabs: readonly { id: PanelTab; label: string; Icon: LucideIcon }[] = [{ id: "commentary", label: "Commentary", Icon: MessageSquare }, { id: "research", label: "Research", Icon: Compass }, { id: "notes", label: "Notes", Icon: NotebookPen }];
const key = "drashx:reader-panel-tab", listeners = new Set<() => void>();
let chosen: PanelTab | undefined;
const read = (): PanelTab => { if (chosen) return chosen; try { const last = localStorage.getItem(key); return tabs.find(one => one.id === last)?.id ?? "commentary"; } catch { return "commentary"; } };
const listen = (heard: () => void) => { listeners.add(heard); return () => { listeners.delete(heard); }; };

/** The tab used last on this device. */
export function usePanelTab(): [PanelTab, (tab: PanelTab) => void] {
  const tab = useSyncExternalStore(listen, read, () => "commentary" as const);
  return [tab, useCallback(next => { chosen = next; try { localStorage.setItem(key, next); } catch { /* Kept until the page closes. */ } listeners.forEach(tell => tell()); }, [])];
}

/** What the reader's side panel shows for the selected verse (AUS-295). `notes` adds the private notes tab, `draft` when one is unsaved.
 * In a narrow panel the other tabs are icons, so three fit. */
export function PanelTabs({ id, tab, notes, draft, onChange }: { id: string; tab: PanelTab; notes: boolean; draft: boolean; onChange: (tab: PanelTab) => void }) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const shown = notes ? tabs : tabs.slice(0, 2);
  function move(event: KeyboardEvent, index: number) {
    const next = event.key === "Home" ? 0 : event.key === "End" ? shown.length - 1 : event.key === "ArrowLeft" ? (index + shown.length - 1) % shown.length : event.key === "ArrowRight" ? (index + 1) % shown.length : -1;
    if (next < 0) return;
    event.preventDefault(); onChange(shown[next].id); buttons.current[next]?.focus({ preventScroll: true });
  }
  return <div className="@container min-w-0 flex-1"><div role="tablist" aria-label="Panel" className={`${segmentTrackClass} inline-flex max-w-full`}>{shown.map(({ id: value, label, Icon }, index) =>
    <button key={value} ref={element => { buttons.current[index] = element; }} type="button" role="tab" id={`${id}-${value}-tab`} aria-controls={`${id}-${value}`} aria-selected={tab === value} aria-label={label} title={label} aria-describedby={value === "notes" && draft ? `${id}-draft` : undefined} tabIndex={tab === value ? 0 : -1}
      onClick={() => onChange(value)} onKeyDown={event => move(event, index)} className={`${segmentClass} ${notes ? tab === value ? "@max-[16rem]:px-2" : "@max-[16rem]:w-11 @max-[16rem]:shrink-0 @max-[16rem]:px-0" : ""}`}>
      {notes && tab !== value && <Icon aria-hidden="true" strokeWidth={1.5} className="size-5 shrink-0 @min-[16rem]:hidden" />}<span className={`truncate ${notes && tab !== value ? "@max-[16rem]:hidden" : ""}`}>{label}</span>
      {value === "notes" && draft && <><span aria-hidden="true" className="absolute end-1.5 top-3 size-1.5 rounded-full bg-fg-primary" /><span id={`${id}-draft`} hidden>Unsaved note</span></>}
    </button>)}</div></div>;
}
