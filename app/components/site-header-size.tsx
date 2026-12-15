"use client";

import { useEffect, useRef } from "react";

/** Keep sticky reader controls below the live header even when the nav wraps. */
export function SiteHeaderSize() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const header = marker.current?.closest("header");
    if (!header) return;

    const root = document.documentElement;
    let height = "";
    function update() {
      if (!header) return;
      height = `${header.getBoundingClientRect().height}px`;
      root.style.setProperty("--site-header-height", height);
    }

    const observer = new ResizeObserver(update);
    observer.observe(header);
    update();
    return () => {
      observer.disconnect();
      if (root.style.getPropertyValue("--site-header-height") === height) {
        root.style.removeProperty("--site-header-height");
      }
    };
  }, []);

  return <span ref={marker} hidden />;
}
