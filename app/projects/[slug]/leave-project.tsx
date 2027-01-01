"use client";

import { LogOut } from "lucide-react";
import Link from "next/link";
import { unstable_rethrow, useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { ButtonProgress } from "@/app/components/button-progress";
import { ModalDialog } from "@/app/components/modal-dialog";
import { StatusNotice } from "@/app/components/status-notice";

/** `gone`: an earlier try had already worked, or someone removed them. `unknown`: no answer, so the page must not say either way. */
export type LeaveResult = { state: "left" | "gone" | "member" | "owner" | "unknown" };
const problems = {
  member: "You’re still in this project. Try again.",
  owner: "An owner can’t leave their own project.",
  unknown: "We couldn’t confirm whether you left.",
};

/** For a collaborator, never an owner. Only their access ends; their work stays, with their name (#278). */
export function LeaveProject({ title, leave }: { title: string; leave: () => Promise<LeaveResult> }) {
  const router = useRouter(), [open, setOpen] = useState(false), [problem, setProblem] = useState<keyof typeof problems | null>(null), [pending, start] = useTransition(), cancel = useRef<HTMLButtonElement>(null);
  function submit() {
    setProblem(null);
    start(async () => {
      let state: LeaveResult["state"] = "unknown";
      try { ({ state } = await leave()); } catch (error) { unstable_rethrow(error); }
      if (state === "left" || state === "gone") router.replace(`/projects?left=${state === "left" ? "1" : "gone"}`);
      else setProblem(state);
    });
  }
  return <>
    <button type="button" onClick={() => { setProblem(null); setOpen(true); }} className="inline-flex min-h-11 w-fit items-center gap-2 rounded-full px-3 text-sm font-medium text-status-error hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><LogOut aria-hidden="true" strokeWidth={1.5} className="size-4" />Leave project</button>
    {open && <ModalDialog sheet title={`Leave ${title}?`} busy={pending} initialFocus={cancel} onClose={() => setOpen(false)} description="You will lose access. Your work stays in the project with your name. To come back, you need a new invitation."
      footer={<>
        <button ref={cancel} type="button" disabled={pending} onClick={() => setOpen(false)} className={actionButtonClass("quiet")}>{problem === "unknown" ? "Close" : "Cancel"}</button>
        <button type="button" disabled={pending} aria-busy={pending || undefined} onClick={submit} className={`${actionButtonClass("tonal")} text-status-error`}><ButtonProgress pending={pending}>Leave project</ButtonProgress></button>
      </>}>{problem && <div className="mt-3"><StatusNotice tone={problem === "unknown" ? "warning" : "error"}>{problems[problem]}{problem === "unknown" && <> Try again, or <Link href="/projects" prefetch={false} className="text-md-primary underline">check your projects</Link>.</>}</StatusNotice></div>}</ModalDialog>}
  </>;
}
