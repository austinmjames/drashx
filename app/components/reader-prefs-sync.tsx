"use client";

import { useEffect, useLayoutEffect } from "react";
import { useReaderPrefs } from "@/app/components/use-reader-prefs";
import { applyReaderPrefs, getReaderPrefs, updateReaderPrefs } from "@/lib/reader-prefs";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Keeps the document theme and type-size variables aligned with saved
 * settings, including a system-theme change and the reader shortcuts.
 */
export function ReaderPrefsSync() {
  const prefs = useReaderPrefs();

  useIsoLayoutEffect(() => {
    applyReaderPrefs(prefs);
  }, [prefs]);

  useEffect(() => {
    if (prefs.theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyReaderPrefs(getReaderPrefs());
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [prefs.theme]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || !event.shiftKey) return;
      const key = event.key.toLowerCase();
      if (key === "l") {
        event.preventDefault();
        const order = ["light", "dark", "system"] as const;
        const current = getReaderPrefs().theme;
        const next = order[(order.indexOf(current) + 1) % order.length];
        updateReaderPrefs({ theme: next });
      }
      if (key === "p") {
        event.preventDefault();
        const current = getReaderPrefs().layout;
        updateReaderPrefs({ layout: current === "side" ? "stacked" : "side" });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return null;
}
