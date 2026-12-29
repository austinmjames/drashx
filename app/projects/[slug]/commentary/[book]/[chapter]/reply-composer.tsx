"use client";

import { IconAction } from "@/app/components/icon-action";
import { useEffect, useId, useRef, useState } from "react";
import { accountControlClass } from "@/app/components/account-fields";
import type { MentionTarget } from "@/lib/personal-review";
import { WritingScopeNotice } from "@/app/components/writing-scope-notice";
import { MentionTextarea } from "./mention-textarea";

/** A fixed-size icon button must not inherit the horizontal padding of a text button. */
export function ReplyComposer({ candidates }: { candidates: readonly MentionTarget[] }) {
  const root = useRef<HTMLDivElement>(null);
  const scopeId=useId();
  const [canSend, setCanSend] = useState(false);
  useEffect(() => {
    const form = root.current?.closest("form");
    if (!form) return;
    const clear = () => setCanSend(false);
    form.addEventListener("reset", clear);
    return () => form.removeEventListener("reset", clear);
  }, []);
  return (
    <div ref={root} className="grid min-w-0 gap-1" onInput={event => {
      if (event.target instanceof HTMLTextAreaElement) setCanSend(Boolean(event.target.value.trim()));
    }}>
      <WritingScopeNotice kind="discussion" id={scopeId}/>
      <div className="flex min-w-0 items-end gap-1.5">
      <div className="min-w-0 flex-1">
        {candidates.length ? <MentionTextarea label="Write a reply" placeholder="Write a reply…" candidates={candidates} descriptionId={scopeId} /> :
          <textarea aria-label="Write a reply" aria-describedby={scopeId} name="comment" rows={2} required maxLength={4000} placeholder="Write a reply…" className={`${accountControlClass} resize-y py-2 text-sm`} />}
      </div>
      <IconAction action="send" label="Send reply" pendingLabel="Sending…" disabled={!canSend} />
      </div>
    </div>
  );
}
