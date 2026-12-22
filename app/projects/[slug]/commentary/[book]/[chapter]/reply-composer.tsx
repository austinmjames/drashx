"use client";

import { Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { accountControlClass } from "@/app/components/account-fields";
import type { MentionTarget } from "@/lib/personal-review";
import { MentionTextarea } from "./mention-textarea";

/** A fixed-size icon button must not inherit the horizontal padding of a text button. */
export function ReplyComposer({ candidates }: { candidates: readonly MentionTarget[] }) {
  const root = useRef<HTMLDivElement>(null);
  const [canSend, setCanSend] = useState(false);
  useEffect(() => {
    const form = root.current?.closest("form");
    if (!form) return;
    const clear = () => setCanSend(false);
    form.addEventListener("reset", clear);
    return () => form.removeEventListener("reset", clear);
  }, []);
  return (
    <div ref={root} className="flex min-w-0 items-end gap-1.5" onInput={event => {
      if (event.target instanceof HTMLTextAreaElement) setCanSend(Boolean(event.target.value.trim()));
    }}>
      <div className="min-w-0 flex-1">
        {candidates.length ? <MentionTextarea label="Write a reply" placeholder="Write a reply…" candidates={candidates} /> :
          <textarea aria-label="Write a reply" name="comment" rows={2} required maxLength={4000} placeholder="Write a reply…" className={`${accountControlClass} resize-y py-2 text-sm`} />}
      </div>
      <button type="submit" aria-label="Send reply" title="Send reply" disabled={!canSend}
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-md-primary p-0 text-md-on-primary hover:bg-md-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:cursor-not-allowed disabled:bg-md-secondary-container disabled:text-md-on-secondary-container forced-colors:border">
        <Send aria-hidden="true" className="size-5 shrink-0" />
      </button>
    </div>
  );
}
