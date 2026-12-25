"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";
import { actionButtonClass } from "./action-button";
import { dialogSurfaceClass } from "./dialog-surface";

/** Shared modal (#498). Render it only while open.
 * The browser traps focus and makes the page behind inert. This adds first focus, Escape, a scrim tap,
 * and returning focus to whatever opened it. `sheet` sits at the bottom on phones and is centered from 768px.
 * `closeLabel` adds a Close button beside the title. The title and button stay put while the content scrolls,
 * and the whole dialog stays inside the part of the screen the browser leaves visible.
 * While `busy`, it cannot be dismissed. */
export function ModalDialog({ title, description, children, footer, onClose, busy = false, sheet = false, closeLabel, initialFocus, className = "" }: {
  title: string; description?: ReactNode; children?: ReactNode; footer?: ReactNode; onClose: () => void;
  busy?: boolean; sheet?: boolean; closeLabel?: string; initialFocus?: RefObject<HTMLElement | null>; className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null), heading = useRef<HTMLHeadingElement>(null), id = useId();
  useEffect(() => {
    const element = dialog.current, opener = document.activeElement;
    if (!element) return;
    if (!element.open) element.showModal();
    // With a Close button first in line, start on the title so opening never rings the button.
    (initialFocus?.current ?? (closeLabel ? heading.current : null))?.focus({ preventScroll: true });
    return () => {
      if (element.open) element.close();
      // Leave focus alone when the caller has already moved it somewhere useful.
      requestAnimationFrame(() => { if (opener instanceof HTMLElement && opener.isConnected && (document.activeElement === document.body || !document.activeElement)) opener.focus({ preventScroll: true }); });
    };
  }, [initialFocus, closeLabel]);
  const place = sheet ? "inset-x-0 bottom-0 top-auto mx-auto w-full max-w-lg !rounded-b-none md:inset-0 md:m-auto md:!rounded-b-2xl" : "inset-0 m-auto w-[calc(100%-2rem)] max-w-md";
  const height = "max-h-[calc(100dvh-max(2rem,env(safe-area-inset-top)+1rem))]";
  return <dialog ref={dialog} aria-labelledby={`${id}-title`} aria-describedby={description ? `${id}-description` : undefined} aria-busy={busy || undefined}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); if (!busy) onClose(); }}
    onClick={event => { if (event.target === event.currentTarget && !busy) onClose(); }}
    className={`fixed ${height} overflow-hidden p-0 ${dialogSurfaceClass} ${place} ${className}`}>
    <div className={`flex ${height} min-w-0 flex-col`}>
      <div className={`flex shrink-0 items-center gap-2 px-4 sm:px-5 ${closeLabel ? "pt-2" : "pt-4 sm:pt-5"}`}>
        <h2 ref={heading} id={`${id}-title`} tabIndex={closeLabel ? -1 : undefined} className="min-w-0 flex-1 text-lg font-semibold wrap-anywhere outline-none">{title}</h2>
        {closeLabel && <button type="button" disabled={busy} aria-label={closeLabel} title={closeLabel} className={`${actionButtonClass("quiet", true)} -me-2`} onClick={onClose}><X aria-hidden="true" className="size-5" /></button>}
      </div>
      <div className={`dx-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-2 sm:px-5 ${sheet && !footer ? "pb-[max(1rem,env(safe-area-inset-bottom))]" : "pb-2"}`}>
        {description && <p id={`${id}-description`} className="text-sm leading-6 text-fg-secondary wrap-anywhere">{description}</p>}
        {children}
      </div>
      {footer && <div className="flex flex-wrap justify-end gap-2 px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-5">{footer}</div>}
    </div>
  </dialog>;
}
