"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

const key = "drashx:reader-pane", least = 25, most = 60, usual = 38;
/** Never narrower than the 18rem its column allows. */
function clamp(share: number, row?: HTMLElement | null) {
  const narrowest = row?.clientWidth ? Math.ceil(18 * parseFloat(getComputedStyle(document.documentElement).fontSize) / row.clientWidth * 100) : 0;
  return Math.min(most, Math.max(least, narrowest, Math.round(share)));
}

/** Drags the border between the reader and its side panel (AUS-295). The width is a share of the row, kept on this device and
 * set before the page is painted (`readerPrefsInitScript`). Arrow keys move it, and a double click puts it back.
 * Its parent is a positioned grid whose last column is `minmax(18rem, var(--studio-pane, 38%))`. */
export function PaneDivider({ label, controls }: { label: string; controls: string }) {
  const [share, setShare] = useState(usual), handle = useRef<HTMLDivElement>(null), dragging = useRef(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShare(clamp(parseFloat(document.documentElement.style.getPropertyValue("--studio-pane")) || usual, handle.current?.parentElement)));
    return () => cancelAnimationFrame(frame);
  }, []);
  function show(next: number) { document.documentElement.style.setProperty("--studio-pane", `${next}%`); setShare(next); }
  function keep(next: number) { show(next); try { localStorage.setItem(key, String(next)); } catch { /* Kept until the page closes. */ } }
  const at = (event: PointerEvent) => {
    const row = handle.current!.parentElement!.getBoundingClientRect(), rtl = getComputedStyle(handle.current!).direction === "rtl";
    return clamp(((rtl ? event.clientX - row.left : row.right - event.clientX) - handle.current!.offsetWidth / 2) / row.width * 100, handle.current!.parentElement);
  };
  function press(event: KeyboardEvent<HTMLDivElement>) {
    const wider = getComputedStyle(event.currentTarget).direction === "rtl" ? "ArrowRight" : "ArrowLeft";
    const next = event.key === "Home" ? least : event.key === "End" ? most : event.key === "ArrowLeft" || event.key === "ArrowRight" ? clamp(share + (event.key === wider ? 2 : -2), event.currentTarget.parentElement) : null;
    if (next === null) return;
    event.preventDefault(); keep(next);
  }
  const end = () => { if (dragging.current) { dragging.current = false; keep(share); } };
  return <div ref={handle} role="separator" tabIndex={0} aria-orientation="vertical" aria-label={label} aria-controls={controls} aria-valuemin={least} aria-valuemax={most} aria-valuenow={share} title="Drag to resize"
    onKeyDown={press} onDoubleClick={() => keep(usual)}
    onPointerDown={event => { if (event.button) return; dragging.current = true; event.currentTarget.setPointerCapture(event.pointerId); event.preventDefault(); event.currentTarget.focus({ preventScroll: true }); }}
    onPointerMove={event => { if (dragging.current) show(at(event)); }} onPointerUp={end} onPointerCancel={end}
    className="group/divider absolute inset-y-0 end-[max(18rem,var(--studio-pane,38%))] z-10 hidden w-3 cursor-col-resize touch-none outline-none md:block lg:w-5">
    <span aria-hidden="true" className="sticky top-1/2 mx-auto block h-12 w-1 rounded-full bg-border-control opacity-60 group-hover/divider:opacity-100 group-focus-visible/divider:opacity-100 group-focus-visible/divider:outline-2 group-focus-visible/divider:outline-offset-2 group-focus-visible/divider:outline-focus-ring" />
  </div>;
}
