"use client";

import { useEffect, useId, useRef, useState } from "react";
import { accountButtonClass, accountSecondaryButtonClass } from "./account-fields";
import { showActionToast } from "./action-toast";

export type ActionConfirmation = { title: string; description: string; action: string; destructive?: boolean };
type Intent = { resolve: (accepted: boolean) => void; trigger: HTMLElement | null };

/** Reversible and consequential actions share a keyboard-accessible,
 * single-intent confirmation. No action occurs on Escape or unmount. */
export function useActionConfirmation() {
  const [request, setRequest] = useState<ActionConfirmation | null>(null);
  const intent = useRef<Intent | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const id = useId();

  function finish(accepted: boolean) {
    const pending = intent.current;
    if (!pending) return;
    intent.current = null;
    if (dialog.current?.open) dialog.current.close();
    setRequest(null);
    pending.resolve(accepted);
    if (!accepted && pending.trigger?.isConnected) {
      requestAnimationFrame(() => pending.trigger?.focus({ preventScroll: true }));
    }
  }

  function confirm(next: ActionConfirmation, trigger?: HTMLElement | null): Promise<boolean> {
    if (intent.current) return Promise.resolve(false);
    return new Promise(resolve => {
      intent.current = { resolve, trigger: trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null) };
      setRequest(next);
    });
  }

  useEffect(() => {
    if (!request || !dialog.current || !intent.current) return;
    try {
      dialog.current.showModal();
      cancel.current?.focus({ preventScroll: true });
    } catch {
      // Unsupported or detached dialogs fail closed rather than silently
      // taking a consequential action.
      const pending = intent.current;
      intent.current = null;
      pending?.resolve(false);
      showActionToast("The confirmation could not be opened. Try again.", "error");
    }
  }, [request]);

  useEffect(() => () => {
    const pending = intent.current;
    intent.current = null;
    pending?.resolve(false);
  }, []);

  const confirmationDialog = request ? (
    <dialog ref={dialog} data-dx-action-confirmation aria-labelledby={id + "-title"} aria-describedby={id + "-description"}
      className="fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-md overflow-auto rounded-2xl border border-border-control bg-md-dialog p-4 text-fg-primary shadow-xl backdrop:bg-scrim/50 forced-colors:border-2 sm:p-5"
      onCancel={event => { event.preventDefault(); event.stopPropagation(); finish(false); }}
      onKeyDown={event => { if (event.key === "Escape") event.stopPropagation(); }}
      onClose={event => { event.stopPropagation(); if (!dialog.current?.open) finish(false); }}>
      <h2 id={id + "-title"} className="text-lg font-semibold">{request.title}</h2>
      <p id={id + "-description"} className="mt-2 text-sm leading-relaxed text-fg-secondary wrap-anywhere">{request.description}</p>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button ref={cancel} type="button" className={accountSecondaryButtonClass + " forced-colors:border"} onClick={() => finish(false)}>Cancel</button>
        <button type="button" className={(request.destructive ? accountSecondaryButtonClass + " text-status-error" : accountButtonClass) + " forced-colors:border"} onClick={() => finish(true)}>{request.action}</button>
      </div>
    </dialog>
  ) : null;

  return { confirm, confirmationDialog };
}
