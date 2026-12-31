"use client";

import { useCallback, useRef, useSyncExternalStore, type PointerEvent } from "react";

/** How much of the phone the panel covers: the lower half, with the verse above it, or all of it. */
export type SheetStop = "half" | "full";
const key = "drashx:reader-sheet", listeners = new Set<() => void>(), listen = (heard: () => void) => { listeners.add(heard); return () => { listeners.delete(heard); }; };
let chosen: SheetStop | undefined;
const read = (): SheetStop => { if (chosen) return chosen; try { return localStorage.getItem(key) === "full" ? "full" : "half"; } catch { return "half"; } };
/** The height used last on this device (AUS-235). */
export function useSheetStop(): [SheetStop, (stop: SheetStop) => void] {
  const stop = useSyncExternalStore(listen, read, () => "half" as const);
  return [stop, useCallback(next => { chosen = next; try { localStorage.setItem(key, next); } catch { /* Kept until the page closes. */ } listeners.forEach(tell => tell()); }, [])];
}

/** Drags the phone panel up, down or away. A press or the keyboard does the same between its two heights. */
export function SheetHandle({ stop, onStop, onClose }: { stop: SheetStop; onStop: (stop: SheetStop) => void; onClose: () => void }) {
  const drag = useRef<{ from: number; top: number; room: number; at: number; speed: number; last: number; moved: boolean } | null>(null), skip = useRef(false);
  const handle = useRef<HTMLButtonElement>(null), sheet = () => handle.current?.closest("dialog");
  const label = stop === "half" ? "Expand panel" : "Shrink panel";
  function press(event: PointerEvent<HTMLButtonElement>) {
    const dialog = sheet(); skip.current = false;
    if (!dialog || event.button) return;
    const box = dialog.getBoundingClientRect(), ceiling = parseFloat(dialog.style.getPropertyValue("--studio-sheet-top")) || 0;
    drag.current = { from: event.clientY, top: box.top - ceiling, room: box.bottom - ceiling, at: event.clientY, speed: 0, last: event.timeStamp, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event: PointerEvent) {
    const now = drag.current, dialog = sheet();
    if (!now || !dialog) return;
    if (!now.moved && Math.abs(event.clientY - now.from) < 5) return;
    now.moved = true; now.speed = (event.clientY - now.at) / Math.max(1, event.timeStamp - now.last); now.at = event.clientY; now.last = event.timeStamp;
    dialog.dataset.sheetDrag = ""; dialog.style.setProperty("--studio-sheet-down", `${Math.min(now.room - 60, Math.max(0, now.top + event.clientY - now.from))}px`);
  }
  function release(event: PointerEvent, cancelled = false) {
    const now = drag.current, dialog = sheet(); drag.current = null;
    if (!now?.moved || !dialog) return;
    skip.current = !cancelled;
    const down = (now.top + event.clientY - now.from) / now.room, flick = event.timeStamp - now.last < 80 ? now.speed : 0;
    delete dialog.dataset.sheetDrag; dialog.style.removeProperty("--studio-sheet-down");
    if (cancelled) return;
    if (down > .7 || flick > .6 && stop === "half") onClose();
    else onStop(flick < -.6 || flick <= .6 && down < .22 ? "full" : "half");
  }
  return <button ref={handle} type="button" data-sheet-handle aria-label={label} title={label} onPointerDown={press} onPointerMove={move} onPointerUp={release} onPointerCancel={event => release(event, true)}
    onClick={() => { if (skip.current) { skip.current = false; return; } onStop(stop === "half" ? "full" : "half"); }}
    className="group/handle -mt-2 -mb-4 flex h-11 w-full touch-none cursor-grab items-start justify-center pt-2 focus-visible:outline-none">
    <span aria-hidden="true" className="h-1 w-9 rounded-full bg-border-control group-focus-visible/handle:outline-2 group-focus-visible/handle:outline-offset-2 group-focus-visible/handle:outline-focus-ring" />
  </button>;
}
