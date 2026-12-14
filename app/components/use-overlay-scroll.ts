"use client";

import { useEffect, type RefObject } from "react";

const FINE_POINTER = "(hover: hover) and (pointer: fine)";

/**
 * Shows an overlay thumb while `source` scrolls and clears it about a
 * second after scrolling stops. A coarse pointer and reduced motion skip
 * the fade; the stylesheet keeps the thumb visible in the latter case.
 */
export function bindOverlayScroll(node: HTMLElement, source: EventTarget = node): () => void {
  const fine = window.matchMedia(FINE_POINTER);
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!fine.matches || reduce.matches) return () => {};

  let timer = 0;
  const onScroll = () => {
    node.dataset.scrolling = "";
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      delete node.dataset.scrolling;
    }, 1000);
  };
  source.addEventListener("scroll", onScroll, { passive: true });
  return () => {
    source.removeEventListener("scroll", onScroll);
    window.clearTimeout(timer);
    delete node.dataset.scrolling;
  };
}

export function useOverlayScroll(ref: RefObject<HTMLElement | null>, active = true) {
  useEffect(() => {
    if (!active) return;
    const node = ref.current;
    if (!node) return;
    return bindOverlayScroll(node);
  }, [active, ref]);
}
