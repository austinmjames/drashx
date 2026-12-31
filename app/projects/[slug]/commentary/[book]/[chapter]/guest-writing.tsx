"use client";

import { Check, Lock, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import { accountButtonClass } from "@/app/components/account-fields";
import { actionButtonClass, AddAction } from "@/app/components/action-button";
import { useActionConfirmation } from "@/app/components/action-confirmation";
import { showActionToast } from "@/app/components/action-toast";
import { ButtonProgress } from "@/app/components/button-progress";
import { inputClass } from "@/app/components/form-field";
import { copyText, GuestDraftRow } from "@/app/components/guest-draft-row";
import { ModalDialog } from "@/app/components/modal-dialog";
import { StatusNotice } from "@/app/components/status-notice";
import { changeGuestDrafts, draftCount, draftsHere, guestPassageLabel, useGuestDrafts, type DraftFailure } from "@/lib/guest-drafts-client";
import { discardAllGuestDrafts, guestDraftLimits, guestDraftStorage, saveGuestDraft, type GuestDraft, type GuestPassage } from "@/lib/guest-reader-drafts";
import { publicWritingSignup } from "@/lib/public-writing-return";

type Kind = GuestDraft["kind"];
type Work = { passage: GuestPassage; body: string; previous: GuestDraft | null };
/** Words in progress last for the whole visit, so another verse, tab, chapter or panel never loses them. */
let desk: Partial<Record<Kind, Work>> & { quiet?: boolean } = {};
const listeners = new Set<() => void>(), listen = (tell: () => void) => { listeners.add(tell); return () => { listeners.delete(tell); }; };
const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
const unsaved = (work?: Work) => Boolean(work && work.body.trim() && work.body !== work.previous?.body);
function put(kind: Kind, work: Work | undefined) {
  desk = { ...desk, [kind]: work };
  if (unsaved(desk.commentary) || unsaved(desk.note)) window.addEventListener("beforeunload", warn); else window.removeEventListener("beforeunload", warn);
  listeners.forEach(tell => tell());
}
const nothing = {}, useWork = () => useSyncExternalStore(listen, () => desk, () => nothing as typeof desk);
export const useGuestUnsaved = () => unsaved(useWork().note);

const problems: Record<DraftFailure, string> = {
  unavailable: "This browser does not allow saving. Copy your text before you leave.",
  limit: "There is no room for more drafts in this browser. Delete one, or create an account.",
  conflict: "This draft changed in another tab. Copy your text, then open the draft again.",
  claimed: "This draft is already being imported, so it cannot change. Copy your text to a new draft.",
  corrupt: "The drafts in this browser could not be read, so nothing new can be saved. Copy your text.",
  invalid: "This text could not be saved. Copy it before you leave.",
};
const link = "inline-flex min-h-11 items-center underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring";

/** A visitor without an account writes beside the verse. The words stay in this browser and nothing is sent (AUS-292). */
export function GuestWriting({ kind, passage }: { kind: Kind; passage: { book: string; chapter: number; verse: number } | null }) {
  const now = useWork(), work = now[kind], drafts = useGuestDrafts(), [busy, setBusy] = useState(false), [error, setError] = useState<DraftFailure | null>(null), [saved, setSaved] = useState(false), [listing, setListing] = useState(false);
  const { confirm, confirmationDialog } = useActionConfirmation(), box = useRef<HTMLTextAreaElement>(null);
  const what = kind === "note" ? "note" : "commentary", all = drafts?.ok ? drafts.value : [];
  if (!passage && !work) return <p className="text-sm text-fg-secondary">Select a verse to {kind === "note" ? "write a note" : "open commentary"}.</p>;
  const here = passage ? draftsHere(all, kind, passage) : [];
  const at: GuestPassage | null = work?.passage ?? (passage && { book: passage.book, chapter: passage.chapter, verse: passage.verse, end: passage.verse });
  const writing = Boolean(work) || !here.length, signup = at && publicWritingSignup(at.book, at.chapter, at.verse, at.end);
  const write = (next: Work) => { put(kind, next); requestAnimationFrame(() => box.current?.focus()); };
  async function save() {
    if (!work || !unsaved(work) || busy) return;
    setBusy(true); setError(null);
    const sent = work, result = await changeGuestDrafts(() => saveGuestDraft(guestDraftStorage(), { passage: sent.passage, kind, title: "", body: sent.body.trim() }, sent.previous));
    setBusy(false);
    if (!result.ok) return setError(result.reason);
    // Words typed while it saved are still in progress.
    put(kind, desk[kind]?.body === sent.body ? undefined : desk[kind] && { ...desk[kind], previous: result.value.draft });
    if (result.value.firstSave) setSaved(true); else showActionToast("Saved in this browser.");
  }
  async function cancel() {
    if (unsaved(work) && !(await confirm({ title: "Discard unsaved text?", description: work?.previous ? "Your last saved draft stays in this browser." : "This text has not been saved.", action: "Discard text", destructive: true }))) return;
    setError(null); put(kind, undefined);
  }
  return <div className="grid min-w-0 gap-3">
    <div className="flex min-w-0 items-center justify-between gap-2"><h3 className="min-w-0 font-display text-base font-semibold wrap-anywhere">{at && guestPassageLabel(at)}</h3>
      {!writing && at && <AddAction label={kind === "note" ? "New note" : "Add commentary"} onClick={() => write({ passage: at, body: "", previous: null })} />}</div>
    {writing && at && <form aria-label={kind === "note" ? "Your note" : "Your commentary"} aria-busy={busy} className="grid min-w-0 gap-2" onSubmit={event => { event.preventDefault(); void save(); }} onKeyDown={event => { if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) { event.preventDefault(); void save(); } }}>
      <textarea ref={box} aria-label={kind === "note" ? "Note" : "Commentary"} placeholder={`Write ${kind === "note" ? "a note" : "commentary"}`} dir="auto" rows={6} maxLength={guestDraftLimits.body} disabled={busy} value={work?.body ?? ""} className={`${inputClass} resize-y rounded-xl`}
        onChange={event => { const body = event.target.value; put(kind, !body && !work?.previous && !here.length ? undefined : { passage: at, previous: work?.previous ?? null, body }); }} />
      {error && <div className="grid justify-items-start gap-1"><StatusNotice tone="error">{problems[error]}</StatusNotice><button type="button" onClick={() => void copyText(work?.body ?? "")} className={actionButtonClass("tonal")}>Copy text</button></div>}
      <div className="flex justify-end gap-1">
        {work && <button type="button" aria-label="Cancel" title="Cancel" disabled={busy} onClick={() => void cancel()} className={actionButtonClass("quiet", true)}><X aria-hidden="true" strokeWidth={1.5} className="size-5" /></button>}
        <button type="submit" aria-label={`Save ${what}`} title={`Save ${what}`} disabled={busy || !unsaved(work)} aria-busy={busy} className={actionButtonClass("primary", true)}><ButtonProgress pending={busy}><Check aria-hidden="true" strokeWidth={1.5} className="size-5" /></ButtonProgress></button>
      </div>
    </form>}
    {drafts && !drafts.ok && !error && drafts.reason !== "unavailable" && <StatusNotice tone="warning">The drafts in this browser could not be read. <button type="button" className={link} onClick={() => setListing(true)}>Manage drafts</button></StatusNotice>}
    {here.length > 0 && <ul aria-label="Your drafts on this verse" className="min-w-0 divide-y divide-border-subtle">{here.filter(draft => draft.id !== work?.previous?.id).map(draft => <GuestDraftRow key={draft.id} draft={draft} confirm={confirm} onEdit={unsaved(work) ? undefined : () => write({ passage: draft.passage, body: draft.body, previous: draft })} />)}</ul>}
    {all.length > 0 && !now.quiet && signup && <div className="flex min-w-0 items-center gap-2 rounded-2xl bg-md-surface-high ps-3 text-sm"><p className="min-w-0 flex-1 py-1">{draftCount(all.length)} in this browser. <Link prefetch={false} href={signup} className={link}>Create a free account</Link> to keep {all.length === 1 ? "it" : "them"}.</p>
      <button type="button" aria-label="Hide this message" title="Hide" onClick={() => { desk = { ...desk, quiet: true }; listeners.forEach(tell => tell()); }} className={actionButtonClass("quiet", true)}><X aria-hidden="true" strokeWidth={1.5} className="size-4" /></button></div>}
    <div className="grid justify-items-start text-xs leading-5 text-fg-secondary"><p className="flex gap-1.5"><Lock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />Kept only in this browser. Anyone who uses it can read them.</p>{all.length > 0 && <button type="button" onClick={() => setListing(true)} className={link}>All drafts</button>}</div>
    {saved && signup && <ModalDialog sheet title="Saved in this browser" onClose={() => setSaved(false)} description="Create a free account to keep your writing and use it anywhere."
      footer={<><button type="button" onClick={() => setSaved(false)} className={actionButtonClass("quiet")}>Continue as guest</button><Link prefetch={false} href={signup} className={accountButtonClass}>Create free account</Link></>} />}
    {listing && <GuestDraftList drafts={drafts?.ok ? drafts.value : null} onClose={() => setListing(false)} />}
    {confirmationDialog}
  </div>;
}

function GuestDraftList({ drafts, onClose }: { drafts: readonly GuestDraft[] | null; onClose: () => void }) {
  const { confirm, confirmationDialog } = useActionConfirmation();
  async function clear() {
    if (!(await confirm({ title: "Delete all drafts in this browser?", description: "They are only in this browser and cannot be restored.", action: "Delete all drafts", destructive: true }))) return;
    const result = await changeGuestDrafts(() => discardAllGuestDrafts(guestDraftStorage()));
    if (result.ok) { showActionToast("All drafts deleted."); onClose(); } else showActionToast("The drafts could not be deleted.", "error");
  }
  return <ModalDialog sheet title="Drafts in this browser" closeLabel="Close" onClose={onClose} footer={drafts?.length === 0 ? undefined : <button type="button" onClick={() => void clear()} className={`${actionButtonClass("quiet")} text-status-error`}>Delete all drafts</button>}>
    {!drafts ? <StatusNotice tone="warning">These drafts are damaged or too large to open. Deleting them lets you save again.</StatusNotice> : !drafts.length ? <p className="text-sm text-fg-secondary">No drafts.</p> : <ul className="min-w-0 divide-y divide-border-subtle">{drafts.map(draft => <GuestDraftRow key={draft.id} draft={draft} confirm={confirm} label />)}</ul>}
    {confirmationDialog}
  </ModalDialog>;
}
