"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { useActionConfirmation } from "@/app/components/action-confirmation";
import { showActionToast } from "@/app/components/action-toast";
import { ButtonProgress } from "@/app/components/button-progress";
import { GuestDraftRow } from "@/app/components/guest-draft-row";
import { ModalDialog } from "@/app/components/modal-dialog";
import { StatusNotice } from "@/app/components/status-notice";
import { changeGuestDrafts, draftCount, guestPassageLabel, importSkipped, skipImport, useGuestDrafts } from "@/lib/guest-drafts-client";
import { canImportGuestDrafts, importGuestDraftAction } from "@/lib/guest-reader-import-actions";
import { claimGuestDraft, finishGuestImport, guestDraftStorage, type GuestDraft } from "@/lib/guest-reader-drafts";

const openEvent = "drashx:open-guest-import";
export const notesChangedEvent = "drashx:private-notes-changed";
type Destination = { accountId: string; projectId: number; title: string };
type Outcome = "retry" | "invalid" | "kept" | "conflict";
const outcomes: Record<Outcome, string> = {
  retry: "Not confirmed. It is still in this browser; try again.",
  invalid: "This could not be matched to the text. Copy it, or delete it.",
  kept: "Imported, but the copy in this browser could not be removed.",
  conflict: "This changed in another tab or was imported before. Nothing was replaced.",
};

/** One question on an owner's own private project, about drafts written here before signing in. Only their number shows until they are opened. */
export function GuestImport(destination: Destination) {
  const { accountId, projectId, title } = destination, drafts = useGuestDrafts(), [allowed, setAllowed] = useState(false), [skipped, setSkipped] = useState(false), [open, setOpen] = useState(false);
  const found = drafts?.ok ? drafts.value : [], any = found.length > 0;
  useEffect(() => {
    if (!any) return;
    let left = false;
    void canImportGuestDrafts(projectId).then(value => { if (!left) setAllowed(value); }, () => {});
    return () => { left = true; };
  }, [any, projectId]);
  useEffect(() => { const show = () => setOpen(true); window.addEventListener(openEvent, show); return () => window.removeEventListener(openEvent, show); }, []);
  if (!allowed) return null;
  return <>
    {any && !skipped && !importSkipped(accountId, found) && <aside aria-label="Drafts in this browser" className="mb-3 rounded-2xl bg-md-surface-high ps-3 pe-1 pt-2 text-sm">
      <p className="wrap-anywhere">Import {draftCount(found.length)} from this browser into <bdi>{title}</bdi>?</p>
      <div className="flex justify-end"><button type="button" onClick={() => { skipImport(accountId, found); setSkipped(true); }} className={actionButtonClass("quiet")}>Skip</button><button type="button" onClick={() => setOpen(true)} className={actionButtonClass("tonal")}>Review drafts</button></div></aside>}
    {open && <ImportDialog {...destination} drafts={found} onClose={() => setOpen(false)} />}
  </>;
}
/** The way back after Skip, in the Notes tab of the same project. */
export function GuestImportEntry({ projectId }: { projectId: number }) {
  const drafts = useGuestDrafts(), count = drafts?.ok ? drafts.value.length : 0, [allowed, setAllowed] = useState(false);
  useEffect(() => {
    if (!count) return;
    let left = false;
    void canImportGuestDrafts(projectId).then(value => { if (!left) setAllowed(value); }, () => {});
    return () => { left = true; };
  }, [count, projectId]);
  return count > 0 && allowed ? <button type="button" onClick={() => window.dispatchEvent(new Event(openEvent))} className="inline-flex min-h-11 w-fit items-center text-xs text-fg-secondary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring">{draftCount(count)} in this browser</button> : null;
}
/** Signed in, but without a project to bring them into. */
export function GuestDraftsWaiting() {
  const drafts = useGuestDrafts(), count = drafts?.ok ? drafts.value.length : 0;
  return count > 0 ? <p className="text-sm text-fg-secondary">You can then import {draftCount(count)} from this browser.</p> : null;
}

function ImportDialog({ accountId, projectId, title, drafts, onClose }: Destination & { drafts: readonly GuestDraft[]; onClose: () => void }) {
  const router = useRouter(), { confirm, confirmationDialog } = useActionConfirmation(), [off, setOff] = useState<ReadonlySet<string>>(new Set()), [busy, setBusy] = useState(false), [results, setResults] = useState<Record<string, Outcome>>({}), [locked, setLocked] = useState(false);
  // A draft that began its way to another account or project can only finish there.
  const elsewhere = (draft: GuestDraft) => draft.claim !== null && (draft.claim.accountId !== accountId || draft.claim.projectId !== projectId);
  const ready = (draft: GuestDraft) => !elsewhere(draft) && results[draft.id] !== "invalid" && results[draft.id] !== "conflict";
  const chosen = drafts.filter(draft => ready(draft) && !off.has(draft.id));
  async function run() {
    if (busy || !chosen.length) return;
    setBusy(true); setLocked(false);
    const next: Record<string, Outcome> = {};
    let done = 0, commentary = false, notes = false;
    for (const draft of chosen) {
      // Reserve it for this account and project first; the same reservation makes a retry safe.
      const claimed = await changeGuestDrafts(() => claimGuestDraft(guestDraftStorage(), draft, { accountId, projectId }), true);
      if (!claimed.ok) { if (claimed.reason === "unavailable") { setLocked(true); break; } next[draft.id] = "conflict"; continue; }
      const sent = await importGuestDraftAction(claimed.value).catch(() => ({ ok: false as const, reason: "unconfirmed" as const }));
      if (!sent.ok) { next[draft.id] = sent.reason === "invalid" ? "invalid" : sent.reason === "conflict" ? "conflict" : "retry"; continue; }
      done++; if (draft.kind === "note") notes = true; else commentary = true;
      const cleared = await changeGuestDrafts(() => finishGuestImport(guestDraftStorage(), claimed.value, sent.receipt), true);
      if (!cleared.ok) next[draft.id] = "kept";
    }
    setResults(before => ({ ...before, ...next })); setBusy(false);
    if (commentary) router.refresh();
    if (notes) window.dispatchEvent(new Event(notesChangedEvent));
    if (done) showActionToast(`${draftCount(done)} imported.`);
    if (!Object.keys(next).length && done === chosen.length && done === drafts.length) onClose();
  }
  const group = (kind: GuestDraft["kind"], heading: string, detail: string) => {
    const rows = drafts.filter(draft => draft.kind === kind);
    return rows.length > 0 && <section aria-label={heading} className="mt-3 grid min-w-0"><h3 className="text-sm font-medium wrap-anywhere">{heading}</h3><p className="text-xs leading-5 text-fg-secondary wrap-anywhere">{detail}</p>
      <ul className="min-w-0 divide-y divide-border-subtle">{rows.map(draft => <GuestDraftRow key={draft.id} draft={draft} confirm={confirm}
        choice={<label className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-sm font-medium"><input type="checkbox" className="size-5 shrink-0" disabled={busy || !ready(draft)} checked={ready(draft) && !off.has(draft.id)} onChange={() => setOff(before => { const next = new Set(before); if (!next.delete(draft.id)) next.add(draft.id); return next; })} /><span className="min-w-0 wrap-anywhere">{guestPassageLabel(draft.passage)}</span></label>}
        status={elsewhere(draft) ? <p className="text-xs text-fg-secondary">Its import began for another account or project. Copy it, or delete it.</p> : results[draft.id] && <p role="status" className="text-xs text-status-error">{outcomes[results[draft.id]]}</p>} />)}</ul></section>;
  };
  return <ModalDialog sheet title="Import drafts" busy={busy} onClose={onClose} description="Anyone who used this browser could have written these. Import only what is yours."
    footer={<><button type="button" disabled={busy} onClick={onClose} className={actionButtonClass("quiet")}>{Object.keys(results).length ? "Close" : "Not now"}</button><button type="button" disabled={busy || !chosen.length} aria-busy={busy || undefined} onClick={() => void run()} className={actionButtonClass("primary")}><ButtonProgress pending={busy}>Import {draftCount(chosen.length)}</ButtonProgress></button></>}>
    {locked && <div className="mt-2"><StatusNotice tone="error">This browser cannot import safely. Your drafts are still here to copy.</StatusNotice></div>}
    {group("commentary", `Commentary to ${title}`, "Collaborators can read it, and it can be part of an export.")}
    {group("note", "Notes to your private notebook", "Only you can read them. They are never part of the project.")}
    {!drafts.length && <p className="mt-2 text-sm text-fg-secondary">No drafts.</p>}
    {confirmationDialog}
  </ModalDialog>;
}
