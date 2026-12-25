"use client";

import { Ban, Bell, BellOff, Flag } from "lucide-react";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { answerMessageRequest, blockConversation, reportDirectMessage, setConversationMuted } from "@/app/actions/direct-messages";
import { actionButtonClass } from "@/app/components/action-button";
import { useActionConfirmation } from "@/app/components/action-confirmation";
import { showActionToast } from "@/app/components/action-toast";
import { ModalDialog } from "@/app/components/modal-dialog";
import { SelectMenu } from "@/app/components/select-menu";
import { StatusNotice } from "@/app/components/status-notice";
import { REPORT_REASONS } from "@/lib/direct-messages";

type Result = { ok?: true; error?: string };
function useAction() {
  const [error, setError] = useState(""), [pending, start] = useTransition();
  const run = (action: () => Promise<Result>, done: () => void) => { if (pending) return; setError(""); start(async () => { const result: Result = await action().catch(() => ({ error: "That did not work. Try again." })); if (result.error) setError(result.error); else done(); }); };
  return { error, pending, run };
}

export function ConversationActions({ id, label, muted }: { id: string; label: string; muted: boolean }) {
  const router = useRouter(), { error, pending, run } = useAction(), { confirm, confirmationDialog } = useActionConfirmation();
  const Icon = muted ? BellOff : Bell;
  return <>
    <button type="button" disabled={pending} aria-pressed={muted} aria-label="Mute" title={muted ? "Unmute" : "Mute"} className={actionButtonClass("quiet", true)} onClick={() => run(() => setConversationMuted(id, !muted), () => { showActionToast(muted ? "Unmuted." : "Muted."); router.refresh(); })}><Icon className="size-5" aria-hidden="true" /></button>
    <button type="button" disabled={pending} aria-label="Block" title="Block" className={actionButtonClass("quiet", true)} onClick={async event => {
      if (await confirm({ title: `Block ${label}?`, description: "Neither of you can message the other. Follows between you are removed, and replies, mentions and invitations are restricted. You can unblock in Settings.", action: "Block account", destructive: true }, event.currentTarget)) run(() => blockConversation(id), () => { showActionToast("Account blocked."); router.refresh(); });
    }}><Ban className="size-5" aria-hidden="true" /></button>
    {error && <StatusNotice tone="error">{error}</StatusNotice>}{confirmationDialog}
  </>;
}

export function RequestAnswer({ id }: { id: string }) {
  const router = useRouter(), { error, pending, run } = useAction();
  return <div className="grid gap-2">
    <p className="text-sm text-fg-secondary">Accept to reply. They are not told if you decline.</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={pending} className={actionButtonClass("primary")} onClick={() => run(() => answerMessageRequest(id, true), () => router.refresh())}>Accept</button>
      <button type="button" disabled={pending} className={actionButtonClass("tonal")} onClick={() => run(() => answerMessageRequest(id, false), () => { showActionToast("Request declined."); router.replace("/messages"); })}>Decline</button>
    </div>
    {error && <StatusNotice tone="error">{error}</StatusNotice>}
  </div>;
}

export function ReportMessage({ message }: { message: number }) {
  const [open, setOpen] = useState(false), [reason, setReason] = useState<(typeof REPORT_REASONS)[number]["value"]>("spam"), { error, pending, run } = useAction();
  return <>
    <button type="button" aria-label="Report message" title="Report" onClick={() => setOpen(true)} className={actionButtonClass("quiet", true)}><Flag className="size-4" aria-hidden="true" /></button>
    {open && <ModalDialog sheet title="Report message" description="DrashX gets a copy of this message. The sender is not told." busy={pending} onClose={() => setOpen(false)} footer={<>
      <button type="button" disabled={pending} className={actionButtonClass("quiet")} onClick={() => setOpen(false)}>Cancel</button>
      <button type="button" disabled={pending} className={actionButtonClass("primary")} onClick={() => run(() => reportDirectMessage(message, reason), () => { setOpen(false); showActionToast("Message reported."); })}>Send report</button></>}>
      <div className="py-3"><SelectMenu label="Reason" value={reason} options={REPORT_REASONS} onChange={setReason} fullWidth /></div>
      {error && <StatusNotice tone="error">{error}</StatusNotice>}
    </ModalDialog>}
  </>;
}
