"use client";

import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";
import { dialogSurfaceClass } from "./dialog-surface";

/** Shared modal (#498). Render it only while open.
 * The browser traps focus and makes the page behind inert. This adds first focus, Escape, a scrim tap,
 * and returning focus to whatever opened it. `sheet` sits at the bottom on phones and is centered from 768px.
 * While `busy`, it cannot be dismissed. */
export function ModalDialog({ title, description, children, footer, onClose, busy = false, sheet = false, initialFocus, className = "" }: {
  title: string; description?: ReactNode; children?: ReactNode; footer?: ReactNode; onClose: () => void;
  busy?: boolean; sheet?: boolean; initialFocus?: RefObject<HTMLElement | null>; className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => {
    const element = dialog.current, opener = document.activeElement;
    if (!element) return;
    if (!element.open) element.showModal();
    initialFocus?.current?.focus({ preventScroll: true });
    return () => {
      if (element.open) element.close();
      // Leave focus alone when the caller has already moved it somewhere useful.
      requestAnimationFrame(() => { if (opener instanceof HTMLElement && opener.isConnected && (document.activeElement === document.body || !document.activeElement)) opener.focus({ preventScroll: true }); });
    };
  }, [initialFocus]);
  const place = sheet ? "inset-x-0 bottom-0 top-auto mx-auto w-full max-w-lg !rounded-b-none md:inset-0 md:m-auto md:!rounded-b-2xl" : "inset-0 m-auto w-[calc(100%-2rem)] max-w-md";
  return <dialog ref={dialog} aria-labelledby={`${id}-title`} aria-describedby={description ? `${id}-description` : undefined} aria-busy={busy || undefined}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); if (!busy) onClose(); }}
    onClick={event => { if (event.target === event.currentTarget && !busy) onClose(); }}
    className={`fixed max-h-[calc(100dvh-2rem)] overflow-hidden p-0 ${dialogSurfaceClass} ${place} ${className}`}>
    <div className="flex max-h-[calc(100dvh-2rem)] min-w-0 flex-col">
      <h2 id={`${id}-title`} className="px-4 pt-4 text-lg font-semibold wrap-anywhere sm:px-5 sm:pt-5">{title}</h2>
      <div className="dx-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-2 sm:px-5">
        {description && <p id={`${id}-description`} className="text-sm leading-6 text-fg-secondary wrap-anywhere">{description}</p>}
        {children}
      </div>
      {footer && <div className="flex flex-wrap justify-end gap-2 px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-5">{footer}</div>}
    </div>
  </dialog>;
}
