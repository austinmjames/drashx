"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { showActionToast } from "@/app/components/action-toast";
import { ButtonProgress } from "@/app/components/button-progress";
import { ModalDialog } from "@/app/components/modal-dialog";
import { StatusNotice } from "@/app/components/status-notice";

/** For a collaborator, never an owner. Only their access ends; their work stays, with their name (#278). */
export function LeaveProject({ title, leave }: { title: string; leave: () => Promise<{ ok: true } | { ok: false; error: string }> }) {
  const router = useRouter(), [open, setOpen] = useState(false), [error, setError] = useState(""), [pending, start] = useTransition(), cancel = useRef<HTMLButtonElement>(null);
  function submit() {
    setError("");
    start(async () => {
      const result = await leave().catch(() => ({ ok: false as const, error: "You’re still in this project. Check your connection and try again." }));
      if (!result.ok) return setError(result.error);
      showActionToast("You left the project."); router.replace("/projects");
    });
  }
  return <>
    <button type="button" onClick={() => { setError(""); setOpen(true); }} className="inline-flex min-h-11 w-fit items-center gap-2 rounded-full px-3 text-sm font-medium text-status-error hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><LogOut aria-hidden="true" strokeWidth={1.5} className="size-4" />Leave project</button>
    {open && <ModalDialog sheet title={`Leave ${title}?`} busy={pending} initialFocus={cancel} onClose={() => setOpen(false)} description="You will lose access. Your work stays in the project with your name. To come back, you need a new invitation."
      footer={<>
        <button ref={cancel} type="button" disabled={pending} onClick={() => setOpen(false)} className={actionButtonClass("quiet")}>Cancel</button>
        <button type="button" disabled={pending} aria-busy={pending || undefined} onClick={submit} className={`${actionButtonClass("tonal")} text-status-error`}><ButtonProgress pending={pending}>Leave project</ButtonProgress></button>
      </>}>{error && <div className="mt-3"><StatusNotice tone="error">{error}</StatusNotice></div>}</ModalDialog>}
  </>;
}
