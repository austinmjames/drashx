"use client";

import { useEffect, useId, useRef } from "react";
import { accountButtonClass, accountSecondaryButtonClass } from "@/app/components/account-fields";

export function TranslationLockDialog({ edition, onContinue, onCancel }: {
  edition: string; onContinue: () => void; onCancel: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const title = useId();
  const description = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element || element.open) return;
    element.showModal();
    cancel.current?.focus({ preventScroll: true });
    return () => { if (element.open) element.close(); };
  }, []);

  return <dialog ref={dialog} aria-labelledby={title} aria-describedby={description}
    onCancel={event => { event.preventDefault(); onCancel(); }}
    className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl bg-md-dialog p-6 text-fg-primary shadow-xl backdrop:bg-scrim/50">
    <h2 id={title} className="mb-3 text-xl font-semibold">The first edit locks this project’s translation</h2>
    <p id={description} className="text-sm leading-6 text-fg-secondary">
      Saving the first edit will lock <strong>{edition}</strong> as the base translation for everyone in this project.
      You can still compare other editions. Canceling leaves the project unchanged.
    </p>
    <div className="mt-5 flex flex-wrap justify-end gap-2">
      <button ref={cancel} type="button" className={accountSecondaryButtonClass} onClick={onCancel}>Cancel</button>
      <button type="button" className={accountButtonClass} onClick={onContinue}>Continue editing</button>
    </div>
  </dialog>;
}
