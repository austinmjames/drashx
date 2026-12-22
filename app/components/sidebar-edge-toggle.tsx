"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Ref } from "react";

/** Lives at the outside edge of the rail, not in the destination list.
 * A compact 24px visible handle has a larger 44px interaction target. */
export function SidebarEdgeToggle({collapsed,onToggle,buttonRef,guest=false}:{
 collapsed:boolean;onToggle:()=>void;buttonRef?:Ref<HTMLButtonElement>;guest?:boolean;
}) {
 const label=collapsed?"Expand sidebar":"Collapse sidebar";
 const Icon=collapsed?ChevronRight:ChevronLeft;
 return <button type="button" ref={buttonRef} data-sidebar-edge-toggle aria-label={label} title={label} aria-expanded={!collapsed}
  onClick={onToggle} className={`group/edge absolute end-0 z-30 grid size-11 translate-x-1/2 place-items-center rounded-full focus-visible:outline-none rtl:-translate-x-1/2 ${guest?"top-0":"top-9"}`}>
  <span className="grid size-6 place-items-center rounded-full border border-border-control bg-surface text-fg-secondary shadow-sm group-hover/edge:bg-md-surface-high group-focus-visible/edge:outline-2 group-focus-visible/edge:outline-offset-2 group-focus-visible/edge:outline-focus-ring forced-colors:border">
   <Icon className="size-4 shrink-0 rtl:rotate-180" aria-hidden="true"/>
  </span>
 </button>;
}
