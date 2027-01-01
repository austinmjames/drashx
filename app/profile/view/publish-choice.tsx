"use client";
import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { showActionToast } from "@/app/components/action-toast";
import { ModalDialog } from "@/app/components/modal-dialog";
import { infoPillClass } from "@/app/components/neutral-pill";
import { StatusLine } from "@/app/components/status-line";
import type { PublishChoice } from "@/lib/profile-publish-choice";
import { keepProfilePrivate, publishProfileFromChoice } from "./publish-choice-actions";

/** Asked once (#375). Closing it in any way keeps the profile private and is remembered. */
export function PublishChoiceDialog({ choice }: { choice: PublishChoice }) {
  const [open, setOpen] = useState(true), [failed, setFailed] = useState(""), [pending, start] = useTransition();
  if (!open) return null;
  const keep = () => {
    if (pending) return;
    setOpen(false);
    void keepProfilePrivate(choice.version).catch(() => false).then(saved => {
      if (!saved) showActionToast("Still private. Your answer wasn’t saved.", "error");
    });
  };
  const publish = () => {
    if (pending) return;
    setFailed("");
    start(async () => {
      try { if (await publishProfileFromChoice(choice.token) === false) setFailed("Not published. Reload to review your current details."); }
      catch (problem) { unstable_rethrow(problem); setFailed("Could not reach DrashX. Check your connection and try again."); }
    });
  };
  const button = `${actionButtonClass("tonal")} w-full`;
  return <ModalDialog title="Publish your profile?" sheet closeLabel="Keep private and close" busy={pending} onClose={keep}
    description="Your profile is private. If you publish it, anyone can see these details and find you in DrashX search and suggestions."
    footer={<div className="grid w-full min-w-0 gap-2 sm:grid-cols-2">
      <button type="button" className={button} aria-disabled={pending} onClick={keep}>Keep private</button>
      <button type="button" className={button} aria-disabled={pending} onClick={publish}>Publish &amp; show in search</button>
    </div>}>
    <div className="grid min-w-0 gap-3 py-3">
      <div className="min-w-0"><p className="text-base font-semibold wrap-anywhere">{choice.name}</p><p className="text-sm text-fg-secondary wrap-anywhere">@{choice.handle}</p></div>
      <ul aria-label="Also shown" className="flex min-w-0 flex-wrap gap-1.5">{choice.details.map(label => <li key={label} className={infoPillClass}>{label}</li>)}</ul>
      <p className="text-[13px] leading-5 text-fg-secondary">Change what is shown, or make it private again, in Edit profile.</p>
      {failed && <StatusLine error>{failed}</StatusLine>}
    </div>
  </ModalDialog>;
}
