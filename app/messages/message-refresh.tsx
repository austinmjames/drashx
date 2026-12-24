"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { markConversationRead } from "@/app/actions/direct-messages";

/** Checks for new messages every 20 seconds, only while the page is in view.
 * With `conversation`, also marks what is on screen as read. */
export function MessageRefresh({ conversation, latest }: { conversation?: string; latest?: number }) {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") router.refresh(); };
    const timer = setInterval(refresh, 20_000);
    document.addEventListener("visibilitychange", refresh);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [router]);
  useEffect(() => {
    if (!conversation || !latest) return;
    const mark = () => { if (document.visibilityState === "visible") { document.removeEventListener("visibilitychange", mark); void markConversationRead(conversation, latest).catch(() => undefined); } };
    document.addEventListener("visibilitychange", mark); mark();
    return () => document.removeEventListener("visibilitychange", mark);
  }, [conversation, latest]);
  return null;
}
