"use client";

import { useRef, useState } from "react";
import { Copy, Share2 } from "lucide-react";
import { countEvent } from "@/lib/analytics-tag";
import { accountControlClass, accountSecondaryButtonClass } from "./account-fields";

export function DailyVerseShare({ url }: { url: string }) {
  const [message, setMessage] = useState("");
  const [manual, setManual] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function share() {
    countEvent("share");
    if (typeof navigator.share === "function") {
      try { await navigator.share({ url }); return; }
      catch (error) {
        if (error && typeof error === "object" && "name" in error && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Verse link copied.");
    } catch {
      setManual(true);
      setMessage("Select and copy this verse link.");
      requestAnimationFrame(() => { input.current?.focus(); input.current?.select(); });
    }
  }

  return <div className="grid min-w-0 gap-2">
    <button type="button" className={`${accountSecondaryButtonClass} w-fit`} onClick={() => void share()}>
      {manual ? <Copy aria-hidden="true" className="size-4" /> : <Share2 aria-hidden="true" className="size-4" />}
      Share verse
    </button>
    {manual && <label className="grid min-w-0 gap-1 text-sm">Verse link
      <input ref={input} value={url} readOnly onFocus={event => event.target.select()} className={accountControlClass} />
    </label>}
    <p role="status" className={message ? "text-sm text-fg-secondary" : "sr-only"}>{message}</p>
  </div>;
}
