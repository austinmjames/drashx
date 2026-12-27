"use client";

import { Share2 } from "lucide-react";
import { useRef, useState } from "react";
import { accountControlClass } from "./account-fields";
import { AddAction } from "./action-button";
import { countEvent } from "@/lib/analytics-tag";
import { showActionToast } from "./action-toast";

/** Shares a page anyone with the link can already open: the device's share sheet, else the copied link, else the link to
 * select. `url` is the page's canonical address, made by the server. Nothing is published or changed. */
export function PublicShareButton({ url, title, label }: { url: string; title: string; label: string }) {
  const [manual, setManual] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function share() {
    countEvent("share");
    if (typeof navigator.share === "function") {
      try { await navigator.share({ title, url }); return; }
      catch (error) { if (error instanceof DOMException && error.name === "AbortError") return; }
    }
    try {
      await navigator.clipboard.writeText(url);
      setManual(false);
      showActionToast("Link copied.");
    } catch {
      setManual(true);
      requestAnimationFrame(() => { input.current?.focus(); input.current?.select(); });
    }
  }

  return <>
    <AddAction icon={Share2} iconOnly variant="quiet" label={label} onClick={() => void share()} />
    {manual && <label className="order-last grid w-full min-w-0 gap-1 text-sm">Copy this link
      <input ref={input} value={url} readOnly onFocus={event => event.target.select()} className={accountControlClass} />
    </label>}
  </>;
}
