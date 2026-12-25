"use client";

import { SendHorizontal } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { sendDirectMessage, startMessageRequest } from "@/app/actions/direct-messages";
import { actionButtonClass } from "@/app/components/action-button";
import { inputClass } from "@/app/components/form-field";
import { draftAfterSend, MESSAGE_MAX } from "@/lib/direct-messages";

/** One box for a first message (`handle`) or a reply (`conversation`). The text stays if sending fails, and so does anything typed while a reply is sending. */
export function MessageComposer({ conversation, handle, disabled = false }: { conversation?: string; handle?: string; disabled?: boolean }) {
  const router = useRouter(), box = useRef<HTMLTextAreaElement>(null), lock = useRef(false);
  const [body, setBody] = useState(""), [error, setError] = useState(""), [pending, start] = useTransition();
  const length = body.trim().length, over = length > MESSAGE_MAX;
  function send() {
    if (!length || over || lock.current || disabled) return;
    const sent = body;
    lock.current = true; setError("");
    start(async () => {
      try {
        const result = conversation ? await sendDirectMessage(conversation, sent) : await startMessageRequest(handle ?? "", sent);
        if (result.error) { setError(result.error); return; }
        setBody(current => draftAfterSend(current, sent));
        if (conversation) router.refresh(); else if (result.id) router.replace(`/messages/${result.id}`);
      } catch { setError("Your message was not sent. Try again."); }
      finally { lock.current = false; box.current?.focus({ preventScroll: true }); }
    });
  }
  return <form onSubmit={event => { event.preventDefault(); send(); }} className="grid min-w-0 gap-1">
    <div className="flex min-w-0 items-end gap-2">
      <textarea ref={box} dir="auto" rows={2} aria-label="Message" placeholder="Message" value={body} disabled={disabled} readOnly={pending && !conversation} aria-invalid={over || undefined} aria-describedby="message-help"
        onChange={event => setBody(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && !event.nativeEvent.isComposing) { event.preventDefault(); send(); } }}
        className={`${inputClass} max-h-48 flex-1 resize-none field-sizing-content`} />
      <button type="submit" title="Send" aria-label={pending ? "Sending" : "Send"} aria-busy={pending || undefined} disabled={!length || over || pending || disabled} className={actionButtonClass("primary", true)}><SendHorizontal className="size-5 rtl:rotate-180" aria-hidden="true" /></button>
    </div>
    <p id="message-help" role={error ? "alert" : undefined} className={`text-xs ${error || over ? "text-status-error" : "text-fg-secondary"}`}>{error || (length > MESSAGE_MAX - 200 ? `${length.toLocaleString("en")} of ${MESSAGE_MAX.toLocaleString("en")}` : "")}</p>
  </form>;
}
