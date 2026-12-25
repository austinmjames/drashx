"use client";

import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from "react";
import type { CommentaryOrderSignal } from "@/lib/commentary-order-realtime";
import { supabaseEnv } from "@/lib/supabase/env";

const Subscribe = createContext<(listener: CommentaryOrderSignal) => () => void>(() => () => {});
export const useLiveCommentaryOrder = () => useContext(Subscribe);

export function LiveCommentaryOrder({ projectId, children }: { projectId: number; children: ReactNode }) {
  const listeners = useRef(new Set<CommentaryOrderSignal>());
  const subscribe = useCallback((listener: CommentaryOrderSignal) => {
    const group = listeners.current;
    group.add(listener);
    return () => { group.delete(listener); };
  }, []);
  useEffect(() => {
    const { url, key, configured } = supabaseEnv();
    if (!configured) return;
    let closed = false, stop: (() => void) | undefined;
    // The live client is large and nothing on screen waits for it, so it follows the page.
    // Subscribing asks for the saved order once, which covers any change made before it was ready.
    async function connect() {
      try {
        const [{ createBrowserClient }, { watchCommentaryOrder }] = await Promise.all([import("@supabase/ssr"), import("@/lib/commentary-order-realtime")]);
        if (closed) return;
        stop = watchCommentaryOrder(createBrowserClient(url, key), projectId, verse => {
          for (const listener of listeners.current) listener(verse);
        });
      } catch { /* Notes still work without live order. */ }
    }
    const idle = typeof window.requestIdleCallback === "function";
    const timer = idle ? window.requestIdleCallback(connect, { timeout: 4000 }) : window.setTimeout(connect, 1500);
    return () => {
      closed = true;
      if (idle) window.cancelIdleCallback(timer); else window.clearTimeout(timer);
      stop?.();
    };
  }, [projectId]);
  return <Subscribe.Provider value={subscribe}>{children}</Subscribe.Provider>;
}
