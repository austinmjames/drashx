"use client";

import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import type { Ref } from "react";

type ExpandCollapseProps = {
  /** What opens and closes, in lower case: "sidebar", "commentary". */
  name: string;
  expanded: boolean;
  onToggle: () => void;
  /** The id of the region this shows and hides. */
  controls: string;
  buttonRef?: Ref<HTMLButtonElement>;
} & (
  /** A region beside the content. `start` is the left in English and the right in Hebrew.
   * `edge` sits on the region's outer border (`offset` drops it below a first row); `inline` sits in its header. */
  | { side: "start" | "end"; placement: "edge"; offset?: boolean }
  /** `below` is a region under its heading. */
  | { side: "start" | "end" | "below"; placement?: "inline"; offset?: never }
);

/** The one control that expands or collapses a rail, pane or section (#332, #497).
 * One small neutral face inside a 44px target. The arrow points where the region will go.
 * Not for going back or for closing a dialog: use PageBackLink or ModalDialog. */
export function ExpandCollapse({ name, expanded, onToggle, controls, buttonRef, side, placement = "inline", offset = false }: ExpandCollapseProps) {
  const label = `${expanded ? "Collapse" : "Expand"} ${name}`;
  const Icon = side === "below" ? ChevronDown : (side === "start") === expanded ? ChevronLeft : ChevronRight;
  const edge = placement !== "edge" ? "" : `absolute z-30 ${offset ? "top-9" : "top-0"} ${side === "start" ? "end-0 translate-x-1/2 rtl:-translate-x-1/2" : "start-0 -translate-x-1/2 rtl:translate-x-1/2"}`;
  return <button type="button" ref={buttonRef} data-expand-collapse={placement} aria-label={label} title={label} aria-expanded={expanded} aria-controls={controls} onClick={onToggle}
    className={`group/expand grid size-11 shrink-0 place-items-center rounded-full focus-visible:outline-none ${edge}`}>
    <span className="grid size-6 place-items-center rounded-full border border-border-control bg-surface text-fg-secondary shadow-sm group-hover/expand:bg-md-surface-high group-hover/expand:text-fg-primary group-active/expand:bg-md-secondary-container group-focus-visible/expand:outline-2 group-focus-visible/expand:outline-offset-2 group-focus-visible/expand:outline-focus-ring">
      <Icon aria-hidden="true" className={`size-4 shrink-0 ${side === "below" ? `motion-safe:transition-transform ${expanded ? "rotate-180" : ""}` : "rtl:rotate-180"}`} />
    </span>
  </button>;
}
