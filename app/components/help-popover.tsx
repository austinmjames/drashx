"use client";

import { CircleHelp } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";

/** Keeps a native popover beside its button and inside the screen. Start the popover with `visibility: hidden`.
 * `beside` opens it at the button's end edge rather than under it, so a sidebar stays in view. */
export function useAnchoredPopover(trigger:RefObject<HTMLButtonElement|null>,popup:RefObject<HTMLElement|null>,beside=false) {
  useEffect(() => {
    const panel=popup.current;
    const button=trigger.current;
    if (!panel || !button) return;
    const reposition=() => {
      if (!panel.matches(":popover-open")) return;
      if (!button.getClientRects().length) { panel.hidePopover(); return; }

      const view=window.visualViewport;
      const inset=12;
      const gap=6;
      const xMin=(view?.offsetLeft??0)+inset;
      const yMin=(view?.offsetTop??0)+inset;
      const xMax=(view?.offsetLeft??0)+(view?.width??document.documentElement.clientWidth)-inset;
      const yMax=(view?.offsetTop??0)+(view?.height??document.documentElement.clientHeight)-inset;
      const anchor=button.getBoundingClientRect();
      panel.style.maxWidth=`${Math.max(1,xMax-xMin)}px`;
      panel.style.maxHeight=`${Math.max(1,yMax-yMin)}px`;
      const bounds=panel.getBoundingClientRect();
      if (beside) {
        const start=document.dir==="rtl"?anchor.left-gap-bounds.width:anchor.right+gap;
        panel.style.left=`${Math.max(xMin,Math.min(xMax-bounds.width,start))}px`;
        panel.style.top=`${Math.max(yMin,Math.min(yMax-bounds.height,anchor.top))}px`;
        panel.style.visibility="visible";
        return;
      }
      const below=yMax-anchor.bottom-gap;
      const above=anchor.top-gap-yMin;
      const useTop=below<bounds.height&&above>below;
      panel.style.maxHeight=`${Math.max(1,useTop?above:below)}px`;
      const height=panel.getBoundingClientRect().height;
      const align=document.dir==="rtl"?anchor.right-bounds.width:anchor.left;
      panel.style.left=`${Math.max(xMin,Math.min(xMax-bounds.width,align))}px`;
      panel.style.top=`${Math.max(yMin,Math.min(yMax-height,useTop?anchor.top-gap-height:anchor.bottom+gap))}px`;
      panel.style.visibility="visible";
    };
    const toggled=() => {
      if (panel.matches(":popover-open")) reposition();
      else panel.style.visibility="hidden";
    };
    const resize=new ResizeObserver(reposition);
    resize.observe(button);
    panel.addEventListener("toggle",toggled);
    window.addEventListener("resize",reposition);
    window.addEventListener("scroll",reposition,true);
    window.visualViewport?.addEventListener("resize",reposition);
    window.visualViewport?.addEventListener("scroll",reposition);
    return () => {
      resize.disconnect();
      panel.removeEventListener("toggle",toggled);
      window.removeEventListener("resize",reposition);
      window.removeEventListener("scroll",reposition,true);
      window.visualViewport?.removeEventListener("resize",reposition);
      window.visualViewport?.removeEventListener("scroll",reposition);
    };
  },[trigger,popup,beside]);
}

/** Contextual help stays in the browser's top layer, not the surrounding card. */
export function HelpPopover({label, children, className = ""}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const id=useId();
  const trigger=useRef<HTMLButtonElement>(null);
  const popup=useRef<HTMLDivElement>(null);

  useAnchoredPopover(trigger,popup);

  return <>
    <button ref={trigger} type="button" popoverTarget={id} aria-label={label}
      className={`relative inline-flex size-6 shrink-0 items-center justify-center rounded-full text-fg-secondary before:absolute before:-inset-2.5 before:content-[''] hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring ${className}`}>
      <CircleHelp aria-hidden="true" className="size-4" />
    </button>
    <div ref={popup} id={id} popover="auto" role="note"
      className="fixed inset-auto m-0 w-72 max-w-[calc(100vw-1.5rem)] overflow-auto rounded-xl border border-border-control bg-md-dialog p-3 text-sm leading-relaxed break-words text-fg-primary shadow-lg"
      style={{visibility:"hidden"}}>
      {children}
    </div>
  </>;
}
