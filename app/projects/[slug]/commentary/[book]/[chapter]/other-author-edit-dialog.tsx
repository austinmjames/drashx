"use client";

import { focusInCommentaryPane } from "./commentary-pane-focus";
import { Pencil } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { accountButtonClass, accountSecondaryButtonClass } from "@/app/components/account-fields";

export function OtherAuthorEditDialog({ kind, onContinue, onCancel }: {
  kind: "commentary" | "reply"; onContinue: () => void; onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const title = useId(), description = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    cancel.current?.focus({ preventScroll: true });
    return () => { if (dialog.open) dialog.close(); };
  }, []);

  return <dialog ref={ref} aria-labelledby={title} aria-describedby={description}
    className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl bg-md-dialog p-6 text-fg-primary shadow-xl backdrop:bg-scrim/50"
    onCancel={event => { event.preventDefault(); onCancel(); }}>
    <h2 id={title} className="mb-3 text-xl font-semibold">Edit someone else’s {kind}?</h2>
    <p id={description} className="text-sm leading-6 text-fg-secondary">
      You’re making this change as an admin. The post will still be credited to its original author. Cancel to leave it unchanged.
    </p>
    <div className="mt-5 flex flex-wrap justify-end gap-2">
      <button ref={cancel} type="button" className={accountSecondaryButtonClass} onClick={onCancel}>Cancel</button>
      <button type="button" className={accountButtonClass} onClick={onContinue}>Continue editing</button>
    </div>
  </dialog>;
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
