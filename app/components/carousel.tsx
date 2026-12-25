"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useId, type MouseEvent, type ReactNode, type RefObject } from "react";
import { actionButtonClass } from "./action-button";
import { useCarouselEdges } from "./use-carousel-edges";

/** The quiet chevron at the end of a row that scrolls: no outline, and only there while more is hidden. */
export function CarouselArrow({ previous, label, buttonRef, onClick, id }: { previous: boolean; label: string; buttonRef: RefObject<HTMLButtonElement | null>; onClick: () => void; id: string }) {
  const Icon = previous ? ChevronLeft : ChevronRight, name = `${previous ? "Previous" : "Next"} ${label}`;
  return <button ref={buttonRef} type="button" aria-label={name} title={name} aria-controls={id} onClick={onClick}
    className={`${actionButtonClass("quiet", true)} !text-fg-secondary`}><Icon aria-hidden="true" className="size-5 rtl:-scale-x-100" /></button>;
}

/** One row that never wraps. Swipe it, or use the chevrons that appear when it does not fit (#332).
 * `keepFocus` leaves the cursor in the text while the row is used. */
export function Carousel({ label, children, className = "", keepFocus = false }: { label: string; children: ReactNode; className?: string; keepFocus?: boolean }) {
  const id = useId(), { trackRef, previousRef, nextRef, edges, measure, move } = useCarouselEdges(children);
  const hold = keepFocus ? (event: MouseEvent) => event.preventDefault() : undefined;
  return <div className="flex min-w-0 items-center">
    {edges.previous && <span className="contents" onMouseDown={hold}><CarouselArrow previous label={label} buttonRef={previousRef} onClick={() => move(false)} id={id} /></span>}
    <div ref={trackRef} id={id} onScroll={measure} className={`flex min-w-0 flex-1 items-center overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className}`}>{children}</div>
    {edges.next && <span className="contents" onMouseDown={hold}><CarouselArrow previous={false} label={label} buttonRef={nextRef} onClick={() => move(true)} id={id} /></span>}
  </div>;
}
