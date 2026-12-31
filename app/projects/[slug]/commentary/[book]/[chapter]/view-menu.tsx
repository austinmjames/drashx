"use client";

import { CalendarRange, Check, Columns2, Columns3, Compass, LayoutGrid, Map as MapIcon, NotebookPen, BookOpen, type LucideIcon } from "lucide-react";
import { createContext, useContext, useId, useRef } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { useAnchoredPopover } from "@/app/components/help-popover";
import type { MiddleKind } from "./panel-tabs";

/** What the middle pane can show, in the order both menus list it. */
export const middleViews: readonly { kind: MiddleKind; label: string; Icon: LucideIcon }[] = [
  { kind: "research", label: "Research", Icon: Compass }, { kind: "notes", label: "Notes", Icon: NotebookPen }, { kind: "map", label: "Map", Icon: MapIcon },
  { kind: "timeline", label: "Timeline", Icon: CalendarRange }, { kind: "passage", label: "Second passage", Icon: BookOpen }, { kind: "resources", label: "Resources", Icon: LayoutGrid },
];
export type ReaderView = { room: boolean; three: boolean; kind: MiddleKind; notes: boolean; choose: (three: boolean, kind?: MiddleKind) => void };
export const ReaderViewContext = createContext<ReaderView | null>(null);

const row = "flex min-h-11 w-full min-w-0 items-center gap-3 rounded-xl px-3 text-start text-sm hover:bg-md-surface-high focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring aria-disabled:cursor-not-allowed aria-disabled:text-fg-secondary aria-disabled:hover:bg-transparent aria-pressed:font-semibold";

/** Two panes or three, and what stands in the middle (AUS-304). A phone shows one pane at a time, so it has no such choice. */
export function ViewMenu() {
  const view = useContext(ReaderViewContext), id = useId(), trigger = useRef<HTMLButtonElement>(null), popup = useRef<HTMLDivElement>(null);
  useAnchoredPopover(trigger, popup);
  if (!view) return null;
  const item = (label: string, Icon: LucideIcon, on: boolean, act: () => void, off = false) => <button key={label} type="button" aria-pressed={on} aria-disabled={off || undefined} aria-describedby={off ? `${id}-room` : undefined} onClick={off ? undefined : act} {...off ? {} : { popoverTarget: id, popoverTargetAction: "hide" as const }} className={row}>
    <Icon aria-hidden="true" strokeWidth={1.5} className="size-5 shrink-0 text-fg-secondary" /><span className="min-w-0 flex-1">{label}</span>{on && <Check aria-hidden="true" strokeWidth={1.5} className="size-4 shrink-0" />}</button>;
  return <span className="max-md:hidden">
    <button ref={trigger} type="button" data-view-menu popoverTarget={id} title="Choose the panes" className={actionButtonClass("quiet")}><Columns3 aria-hidden="true" strokeWidth={1.5} className="size-5" />View</button>
    <div ref={popup} id={id} popover="auto" role="group" aria-label="View" style={{ visibility: "hidden" }} className="fixed inset-auto m-0 w-60 max-w-[calc(100vw-1.5rem)] overflow-auto rounded-2xl border border-border-subtle bg-md-dialog p-1 font-sans text-fg-primary shadow-lg">
      {item("2 panes", Columns2, !view.three, () => view.choose(false))}
      {item("3 panes", Columns3, view.three, () => view.choose(true), !view.room)}
      {!view.room && <p id={`${id}-room`} className="px-3 pb-2 ps-11 text-[13px] text-fg-secondary">Widen the window for 3 panes.</p>}
      {view.room && <div role="group" aria-label="Middle pane" className="mt-1 border-t border-border-subtle pt-1">{middleViews.filter(one => view.notes || one.kind !== "notes").map(one => item(one.label, one.Icon, view.three && view.kind === one.kind, () => view.choose(true, one.kind)))}</div>}
    </div>
  </span>;
}
