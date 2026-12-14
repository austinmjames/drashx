"use client";

import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { saveReaderPrefs } from "@/app/actions/profile";
import {
  getReaderPrefs,
  resolveAccountPrefs,
  sameReaderPrefs,
  subscribeReaderPrefs,
  writeReaderPrefs,
  type ReaderPrefs,
} from "@/lib/reader-prefs";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

let appliedAccountPrefs = false;

/**
 * One pass per page load. A saved account replaces this browser before paint.
 * An account with no saved settings keeps the browser copy and uploads it.
 * Later edits are written back. A missing profile table does not mount this.
 */
export function ReaderPrefsAccountSync({ remote }: { remote: ReaderPrefs | null }) {
  const queue = useRef({ latest: null as ReaderPrefs | null, writing: false });

  const enqueue = useCallback((prefs: ReaderPrefs) => {
    const state = queue.current;
    state.latest = prefs;
    if (state.writing) return;

    async function drain() {
      state.writing = true;
      try {
        while (state.latest) {
          const next = state.latest;
          state.latest = null;
          await saveReaderPrefs(next);
        }
      } finally {
        state.writing = false;
        if (state.latest) void drain();
      }
    }

    void drain();
  }, []);

  useIsoLayoutEffect(() => {
    if (appliedAccountPrefs) return;
    appliedAccountPrefs = true;
    const decision = resolveAccountPrefs(getReaderPrefs(), remote);
    if (decision.useRemote && !sameReaderPrefs(getReaderPrefs(), decision.prefs)) {
      writeReaderPrefs(decision.prefs);
    }
    if (decision.shouldUpload) enqueue(decision.prefs);
  }, [enqueue, remote]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = subscribeReaderPrefs(() => {
      clearTimeout(timer);
      timer = setTimeout(() => enqueue(getReaderPrefs()), 400);
    });
    const onHide = () => {
      if (!timer) return;
      clearTimeout(timer);
      timer = undefined;
      enqueue(getReaderPrefs());
    };
    window.addEventListener("pagehide", onHide);
    return () => {
      unsubscribe();
      if (timer) {
        clearTimeout(timer);
        enqueue(getReaderPrefs());
      }
      window.removeEventListener("pagehide", onHide);
    };
  }, [enqueue]);

  return null;
}
