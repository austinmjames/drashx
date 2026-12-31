"use client";

import { holdVerse } from "@/lib/hold-verse";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

/** The widths a reader can set, each a share of the row. `split` is the panel's while a middle pane stands before it; `middle` is that pane's, and `alone` is the same width beside a collapsed panel. */
const panes = {
  panel: { key: "drashx:reader-pane", variable: "--studio-pane", least: 25, most: 60, usual: 38, place: "end-[max(18rem,var(--studio-pane,38%))]" },
  split: { key: "drashx:reader-pane-split", variable: "--studio-pane-split", least: 18, most: 34, usual: 27, place: "end-[max(18rem,var(--studio-pane-split,27%))]" },
  middle: { key: "drashx:reader-research", variable: "--studio-research", least: 18, most: 34, usual: 26, place: "end-[calc(max(18rem,var(--studio-pane-split,27%))+max(18rem,var(--studio-research,26%))+1.25rem)]" },
  alone: { key: "drashx:reader-research", variable: "--studio-research", least: 18, most: 34, usual: 26, place: "end-[calc(5rem+max(18rem,var(--studio-research,26%)))]" },
} as const;
type Pane = keyof typeof panes;
/** Never narrower than the 18rem its column allows. */
function clamp({ least, most }: (typeof panes)[Pane], share: number, row?: HTMLElement | null) {
  const narrowest = row?.clientWidth ? Math.ceil(18 * parseFloat(getComputedStyle(document.documentElement).fontSize) / row.clientWidth * 100) : 0;
  return Math.min(most, Math.max(least, narrowest, Math.round(share)));
}

/** Drags the border before one of the reader's side columns (AUS-295, AUS-297). The width is a share of the row, kept on this device and
 * set before the page is painted (`readerPrefsInitScript`). Arrow keys move it, and a double click puts it back.
 * Its parent is a positioned grid whose side columns are `minmax(18rem, var(...))` with these variables. */
export function PaneDivider({ pane = "panel", label, controls }: { pane?: Pane; label: string; controls: string }) {
  const set = panes[pane], { key, variable, least, most, usual } = set;
  const [share, setShare] = useState<number>(usual), handle = useRef<HTMLDivElement>(null), dragging = useRef(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShare(clamp(set, parseFloat(document.documentElement.style.getPropertyValue(variable)) || usual, handle.current?.parentElement)));
    return () => cancelAnimationFrame(frame);
  }, [set, variable, usual]);
  function show(next: number) { holdVerse(handle.current?.parentElement, () => { document.documentElement.style.setProperty(variable, `${next}%`); setShare(next); }); }
  function keep(next: number) { show(next); try { localStorage.setItem(key, String(next)); } catch { /* Kept until the page closes. */ } }
  const at = (event: PointerEvent) => {
    const grid = handle.current!.parentElement!, row = grid.getBoundingClientRect(), style = getComputedStyle(grid), rtl = style.direction === "rtl";
    const after = pane === "middle" || pane === "alone" ? parseFloat(style.gridTemplateColumns.split(" ").at(-1)!) + parseFloat(style.columnGap) : 0;
    return clamp(set, ((rtl ? event.clientX - row.left : row.right - event.clientX) - handle.current!.offsetWidth / 2 - after) / row.width * 100, grid);
  };
  function press(event: KeyboardEvent<HTMLDivElement>) {
    const wider = getComputedStyle(event.currentTarget).direction === "rtl" ? "ArrowRight" : "ArrowLeft";
    const next = event.key === "Home" ? least : event.key === "End" ? most : event.key === "ArrowLeft" || event.key === "ArrowRight" ? clamp(set, share + (event.key === wider ? 2 : -2), event.currentTarget.parentElement) : null;
    if (next === null) return;
    event.preventDefault(); keep(next);
  }
  const end = () => { if (dragging.current) { dragging.current = false; keep(share); } };
  return <div ref={handle} role="separator" tabIndex={0} aria-orientation="vertical" aria-label={label} aria-controls={controls} aria-valuemin={least} aria-valuemax={most} aria-valuenow={share} title="Drag to resize"
    onKeyDown={press} onDoubleClick={() => keep(usual)}
    onPointerDown={event => { if (event.button) return; dragging.current = true; event.currentTarget.setPointerCapture(event.pointerId); event.preventDefault(); event.currentTarget.focus({ preventScroll: true }); }}
    onPointerMove={event => { if (dragging.current) show(at(event)); }} onPointerUp={end} onPointerCancel={end}
    className={`group/divider absolute inset-y-0 ${set.place} z-10 hidden w-3 cursor-col-resize touch-none outline-none md:block lg:w-5`}>
    <span aria-hidden="true" className="sticky top-1/2 mx-auto block h-12 w-1 rounded-full bg-border-control opacity-60 group-hover/divider:opacity-100 group-focus-visible/divider:opacity-100 group-focus-visible/divider:outline-2 group-focus-visible/divider:outline-offset-2 group-focus-visible/divider:outline-focus-ring" />
  </div>;
}
