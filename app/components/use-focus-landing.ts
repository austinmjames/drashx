import { useEffect, useRef, type RefObject } from "react";

/** Keeps keyboard and screen-reader users in place when saving or closing a form removes the
 * control they were on. Call the returned function, then the first usable target takes focus
 * once the page has settled. Focus the person has already moved elsewhere is left alone. */
export function useFocusLanding(busy: boolean, ...targets: RefObject<HTMLElement | null>[]) {
  const waiting = useRef(false);
  useEffect(() => {
    if (!waiting.current || busy) return;
    const current = document.activeElement;
    if (current && current !== document.body && !current.matches(":disabled")) { waiting.current = false; return; }
    const target = targets.map((ref) => ref.current).find((node) => node?.isConnected && !node.matches(":disabled"));
    if (!target) return;
    waiting.current = false;
    target.focus({ preventScroll: true });
  });
  return () => { waiting.current = true; };
}
