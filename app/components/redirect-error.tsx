"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * One message for a form that came back with an error: the inline notice, brought into view and focused
 * once. `parameter` is the one-time marker the redirect added; it is removed so a reload stays still.
 */
export function RedirectError({ parameter, id, children }: { parameter: string; id?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), fresh = useSearchParams().get(parameter) === "1";
  useEffect(() => {
    if (!fresh) return;
    // After the page has placed itself at the address anchor.
    const frame = requestAnimationFrame(() => {
      box.current?.focus({ preventScroll: true });
      box.current?.scrollIntoView({ block: "center" });
      const url = new URL(window.location.href);
      url.searchParams.delete(parameter);
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    });
    return () => cancelAnimationFrame(frame);
  }, [fresh, parameter]);
  return <div id={id} ref={box} tabIndex={-1} className="rounded-2xl focus-visible:outline-2 focus-visible:outline-focus-ring">{children}</div>;
}
