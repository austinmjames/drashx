"use client";

import { createBrowserClient } from "@supabase/ssr";
import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from "react";
import { watchCommentaryOrder, type CommentaryOrderSignal } from "@/lib/commentary-order-realtime";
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
    const client = createBrowserClient(url, key);
    return watchCommentaryOrder(client, projectId, verse => {
      for (const listener of listeners.current) listener(verse);
    });
  }, [projectId]);
  return <Subscribe.Provider value={subscribe}>{children}</Subscribe.Provider>;
}
