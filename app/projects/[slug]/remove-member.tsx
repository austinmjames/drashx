"use client";

import { ButtonProgress } from "@/app/components/button-progress";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { showActionToast } from "@/app/components/action-toast";
import { ModalDialog } from "@/app/components/modal-dialog";
import { Skeleton } from "@/app/components/skeleton";
import { StatusNotice } from "@/app/components/status-notice";
import { cleanupOptions, cleanupSummary, type CleanupChoice, type CleanupCounts } from "@/lib/member-cleanup";

type Result = { ok: true } | { ok: false; error: string; stale?: boolean };
const none: CleanupChoice = { commentary: false, replies: false, translations: false };
const danger = `${actionButtonClass("tonal")} text-status-error disabled:opacity-45`;

/** Removing access keeps all work unless the owner ticks something, and ticked work needs a second confirmation. */
export function RemoveMember({ name, preview, remove }: { name: string; preview: () => Promise<CleanupCounts | null>; remove: (counts: CleanupCounts | null, choice: CleanupChoice) => Promise<Result> }) {
  const router = useRouter(), [open, setOpen] = useState(false), [counts, setCounts] = useState<CleanupCounts | null | undefined>(undefined);
  const [choice, setChoice] = useState(none), [confirming, setConfirming] = useState(false), [error, setError] = useState(""), [pending, start] = useTransition();
  const cancel = useRef<HTMLButtonElement>(null), latest = useRef(0);
  const options = counts ? cleanupOptions(counts) : [], chosen = counts ? cleanupSummary(counts, choice) : [];
  async function load() {
    const request = ++latest.current;
    setCounts(undefined);
    const result = await preview().catch(() => null);
    if (request === latest.current) setCounts(result);
  }
  function show() { setChoice(none); setConfirming(false); setError(""); setOpen(true); void load(); }
  function submit() {
    if (chosen.length && !confirming) { setConfirming(true); requestAnimationFrame(() => cancel.current?.focus()); return; }
    setError("");
    start(async () => {
      const result = await remove(counts ?? null, choice).catch(() => ({ ok: false as const, error: "Nothing was removed. Check your connection and try again." }));
      if (result.ok) { setOpen(false); showActionToast(chosen.length ? "Collaborator and chosen work removed" : "Collaborator removed"); router.refresh(); return; }
      setError(result.error); setConfirming(false);
      if ("stale" in result && result.stale) { setChoice(none); void load(); }
    });
  }
  return <>
    <button type="button" onClick={show} aria-label={`Remove collaborator ${name}`} className="min-h-11 w-fit rounded-lg px-3 font-medium text-status-error hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">Remove collaborator</button>
    {open && <ModalDialog sheet title={confirming ? "Delete this work permanently?" : `Remove ${name}?`} busy={pending} initialFocus={cancel} onClose={() => setOpen(false)}
      description={confirming ? `${name} will lose access, and this cannot be undone:` : "They will lose access to this project. Their work stays unless you choose otherwise. Articles always stay."}
      footer={<>
        <button ref={cancel} type="button" className={`${actionButtonClass("quiet")} disabled:opacity-45`} disabled={pending} onClick={() => confirming ? setConfirming(false) : setOpen(false)}>{confirming ? "Go back" : "Cancel"}</button>
        <button type="button" className={danger} disabled={pending} aria-busy={pending || undefined} onClick={submit}><ButtonProgress pending={pending}>{confirming ? "Remove and delete work" : chosen.length ? "Review removal" : "Remove collaborator"}</ButtonProgress></button>
      </>}>
      {confirming ? <ul className="mt-2 list-disc ps-5 text-sm font-medium">{chosen.map(item => <li key={item}>{item}</li>)}</ul> : counts === undefined ? <div aria-busy="true" aria-label="Checking their work" className="mt-3 grid gap-2"><Skeleton className="h-11 w-full" /><Skeleton className="h-11 w-full" /></div>
        : options.some(item => item.available) && <fieldset className="mt-3 grid gap-1"><legend className="mb-1 text-sm font-medium">Also remove (optional)</legend>
          {options.filter(item => item.available).map(item => <label key={item.key} className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-sm"><input type="checkbox" className="mt-0.5 size-5 shrink-0" checked={choice[item.key]} disabled={pending} onChange={() => setChoice(old => ({ ...old, [item.key]: !old[item.key] }))} /><span className="min-w-0"><span className="block font-medium">{item.label}</span>{item.detail && <span className="text-fg-secondary">{item.detail}</span>}</span></label>)}
        </fieldset>}
      {error && <div className="mt-3"><StatusNotice tone="error">{error}</StatusNotice></div>}
    </ModalDialog>}
  </>;
}
