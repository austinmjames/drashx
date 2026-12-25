"use client";

import { focusInCommentaryPane } from "./commentary-pane-focus";
import { Pencil } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { ModalDialog } from "@/app/components/modal-dialog";

export function OtherAuthorEditDialog({ kind, onContinue, onCancel }: {
  kind: "commentary" | "reply"; onContinue: () => void; onCancel: () => void;
}) {
  const cancel = useRef<HTMLButtonElement>(null);
  return <ModalDialog title={`Edit someone else’s ${kind}?`} initialFocus={cancel} onClose={onCancel}
    description="You’re making this change as an admin. The post will still be credited to its original author. Cancel to leave it unchanged."
    footer={<>
      <button ref={cancel} type="button" className={actionButtonClass("quiet")} onClick={onCancel}>Cancel</button>
      <button type="button" className={actionButtonClass("primary")} onClick={onContinue}>Continue editing</button>
    </>} />;
}

export function ConfirmableReplyEdit({ requiresConfirmation, controlClass, children }: {
  requiresConfirmation: boolean; controlClass: string; children: ReactNode;
}) {
  const [confirm, setConfirm] = useState(false);
  const details = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);
  return <>
    <details ref={details} className="max-w-full" onToggle={event => {
      if (event.currentTarget.open) focusInCommentaryPane(event.currentTarget.querySelector("textarea"));
    }}>
      <summary ref={summary} className={`${controlClass} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
        aria-label="Edit reply" title="Edit reply" onClick={event => {
          if (!requiresConfirmation || details.current?.open) return;
          event.preventDefault();
          setConfirm(true);
        }}><Pencil aria-hidden="true" className="size-4" /></summary>
      {children}
    </details>
    {confirm && <OtherAuthorEditDialog kind="reply"
      onCancel={() => { setConfirm(false); requestAnimationFrame(() => summary.current?.focus()); }}
      onContinue={() => {
        setConfirm(false);
        if (details.current) details.current.open = true;

      }} />}
  </>;
}
