"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setMessageAudience } from "@/app/actions/direct-messages";
import { SelectMenu } from "@/app/components/select-menu";
import { StatusNotice } from "@/app/components/status-notice";
import { messageAudienceOptions } from "@/lib/direct-messages";
import type { MessageAudience } from "@/lib/message-request-audience";

/** Saves as soon as a choice is made, and goes back if saving fails. */
export function AudiencePicker({ initial }: { initial: MessageAudience }) {
  const router = useRouter(), [value, setValue] = useState(initial), [saved, setSaved] = useState(initial), [error, setError] = useState(""), [pending, start] = useTransition();
  if (saved !== initial) { setSaved(initial); setValue(initial); }
  function change(next: MessageAudience) {
    if (pending || next === value) return;
    const before = value; setValue(next); setError("");
    start(async () => {
      const result = await setMessageAudience(next).catch(() => ({ error: "That did not work. Try again." }));
      if (result.error) { setValue(before); setError(result.error); } else router.refresh();
    });
  }
  return <div className="grid min-w-0 gap-2">
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 text-sm"><span>Who can message me</span>
      <SelectMenu label="Who can message me" value={value} options={messageAudienceOptions} onChange={change} disabled={pending} /></div>
    {error && <StatusNotice tone="error">{error}</StatusNotice>}
  </div>;
}
