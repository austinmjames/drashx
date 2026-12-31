"use client";

import { useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";

/** One reply form per thread (#571). `home` is its place in the page, `form` the element that moves. */
export type ReplyPlace = { home: RefObject<HTMLDivElement | null>; form: RefObject<HTMLDivElement | null> };

/** Holds the thread's reply form. The element itself moves under the reply being answered,
 * so switching replies keeps the typed words, mentions and undo history. */
export function ReplyFormHome({ home, form, children }: ReplyPlace & { children: ReactNode }) {
  useLayoutEffect(() => {
    const place = home.current, moved = form.current;
    // Leave nothing behind under a reply when the form itself goes away.
    return () => { if (moved) place?.append(moved); };
  }, [home, form]);
  return <div ref={home} className="contents"><div ref={form} className="min-w-0 empty:hidden">{children}</div></div>;
}

/** The space right under a reply. While `active`, the form is here; afterwards it returns home, also when the reply goes away. */
export function ReplySlot({ active, home, form, className = "" }: ReplyPlace & { active: boolean; className?: string }) {
  const slot = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const place = home.current, moved = form.current;
    if (!active || !moved) return;
    slot.current?.append(moved);
    return () => { place?.append(moved); };
  }, [active, home, form]);
  return <div ref={slot} data-reply-slot className={`min-w-0 empty:hidden ${className}`} />;
}
