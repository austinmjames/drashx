"use client";

import { ChevronRight, Lock } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { linkedPersonalNotes, readPersonalNote } from "@/app/actions/research-notebook";
import { NoteEditor } from "@/app/account/notebooks/note-editor";
import { Facts } from "@/app/account/notebooks/note-facts";
import { AddAction } from "@/app/components/action-button";
import { GuardedWorkspaceLink } from "@/app/components/guarded-workspace-link";
import { Skeleton } from "@/app/components/skeleton";
import { StatusNotice } from "@/app/components/status-notice";
import { GuestImportEntry, notesChangedEvent } from "./guest-import";
import { lastNotebook, newNote, noteChanged, noteNearness, openedNote, type LinkedNote, type Notebook, type NoteDraft } from "@/lib/research-notebook";

type Verse = { book: string; chapter: number; verse: number; title: string };
type Desk = { actor: string; draft: NoteDraft | null; found: { notes: LinkedNote[]; more: boolean; notebooks: Notebook[] } | null };
/** Held for the whole visit, so changing the tab, verse, chapter or panel never loses a note in progress. */
let desk: Desk = { actor: "", draft: null, found: null };
const listeners = new Set<() => void>();
const listen = (heard: () => void) => { listeners.add(heard); return () => { listeners.delete(heard); }; };
const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
/** Another account on this browser starts with nothing. */
function put(actor: string, change: Partial<Omit<Desk, "actor">>) {
  desk = { ...(desk.actor === actor ? desk : { draft: null, found: null }), actor, ...change };
  if (desk.draft && noteChanged(desk.draft)) window.addEventListener("beforeunload", warn); else window.removeEventListener("beforeunload", warn);
  listeners.forEach(tell => tell());
}
const useDesk = () => useSyncExternalStore(listen, () => desk, () => null);
/** Whether this account has unsaved words. */
export function useNoteDraft(actor: string | undefined): boolean {
  const now = useDesk();
  useEffect(() => {
    // A sign-out or account switch must also drop the in-memory visit cache,
    // not just hide its contents from the next actor.
    if (desk.actor && desk.actor !== actor) put(actor ?? "", {});
  }, [actor]);
  return Boolean(actor && now?.actor === actor && now.draft && noteChanged(now.draft));
}
const small = "text-xs text-fg-secondary";

/** The reader's own notebook beside the text: notes that name the selected verse or its chapter (AUS-296). */
export function NotebookTab({ actor, passage, importProject, onLeave }: { actor: string; passage: Verse | null; importProject?: number; onLeave?: () => void }) {
  const now = useDesk(), { draft, found } = now?.actor === actor ? now : { draft: null, found: null };
  const [failed, setFailed] = useState(false), [attempt, setAttempt] = useState(0), [opening, setOpening] = useState<string | null>(null), [error, setError] = useState("");
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let left = false;
    linkedPersonalNotes(actor).then(result => { if (left) return; setFailed(!result); if (result) put(actor, { found: result }); }, () => { if (!left) setFailed(true); });
    return () => { left = true; };
  }, [actor, attempt]);
  useEffect(() => { const heard = () => setAttempt(count => count + 1); window.addEventListener(notesChangedEvent, heard); return () => window.removeEventListener(notesChangedEvent, heard); }, []);
  const focus = () => requestAnimationFrame(() => top.current?.focus({ preventScroll: true }));
  const refresh = () => setAttempt(count => count + 1);
  async function open(id: string) {
    setOpening(id); setError("");
    const note = await readPersonalNote(actor, id).catch(() => null);
    setOpening(null);
    if (desk.actor !== actor || desk.draft) return;
    if (!note) { setError("This note could not be opened. Try again."); return; }
    put(actor, { draft: openedNote(note) }); focus();
  }
  function settle(sent?: NoteDraft) {
    if (desk.actor !== actor) return;
    // Words typed while the save was on its way are still a draft.
    if (!sent || desk.draft?.values === sent.values) put(actor, { draft: null });
    refresh(); focus();
  }
  const label = passage && `${passage.title} ${passage.chapter}:${passage.verse}`;
  if (draft) return <div ref={top} tabIndex={-1} className="grid min-w-0 gap-3 outline-none">
    <NoteEditor key={draft.id} beside actor={actor} draft={draft} notebooks={found?.notebooks ?? []} onNotebook={notebook => { if (desk.actor === actor) { const known = desk.found ?? { notes: [], more: true, notebooks: [] }; put(actor, { found: { ...known, notebooks: [...known.notebooks, notebook] } }); } }} heading={<h3 className="min-w-0 font-display text-base font-semibold wrap-anywhere"><bdi>{draft.original.reference || "Private note"}</bdi></h3>}
      onEdit={values => { if (desk.actor === actor && desk.draft?.id === draft.id) put(actor, { draft: { ...desk.draft, values } }); }} onClose={() => { if (desk.actor === actor && desk.draft?.id === draft.id) { put(actor, { draft: null }); focus(); } }} onSaved={(_, sent) => settle(sent)} onDeleted={() => settle()} />
  </div>;
  if (!passage || !label) return <p className="text-sm text-fg-secondary">Select a verse to see your notes.</p>;
  const near = (closeness: 1 | 2) => found?.notes.filter(note => noteNearness(note.places, passage) === closeness) ?? [];
  const here = near(2), chapter = near(1);
  return <div ref={top} tabIndex={-1} className="grid min-w-0 gap-3 outline-none">
    <div className="flex min-w-0 items-center justify-between gap-2"><h3 className="font-display text-base font-semibold wrap-anywhere">{label}</h3>
      <AddAction label="New note" disabled={!found && !failed} onClick={() => { setError(""); put(actor, { draft: newNote({ reference: label, notebook_id: lastNotebook(found?.notebooks ?? []) }) }); }} /></div>
    {error && <StatusNotice tone="error">{error}</StatusNotice>}
    {failed && <StatusNotice tone="error" retry={() => { setFailed(false); refresh(); }}>Your notes could not be loaded.</StatusNotice>}
    {!found ? !failed && <div className="grid gap-2" aria-busy="true"><Skeleton className="h-11 w-full" /><Skeleton className="h-11 w-full" /></div> : <>
      {!here.length && <p role="status" className="text-sm text-fg-secondary">No notes on this verse.</p>}
      <Notes title="This verse" notes={here} opening={opening} onOpen={open} />
      <Notes title="This chapter" notes={chapter} opening={opening} onOpen={open} />
    </>}
    <p className={`flex flex-wrap items-center gap-x-1.5 ${small}`}><Lock aria-hidden="true" className="size-3.5 shrink-0" />Only you can see these. <GuardedWorkspaceLink prefetch={false} href="/account/notebooks" onNavigate={onLeave} className="inline-flex min-h-11 items-center underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring">{found?.more ? "Older notes" : "All notes"}</GuardedWorkspaceLink></p>
    {importProject !== undefined && <GuestImportEntry projectId={importProject} />}
  </div>;
}
function Notes({ title, notes, opening, onOpen }: { title: string; notes: LinkedNote[]; opening: string | null; onOpen: (id: string) => void }) {
  if (!notes.length) return null;
  return <section aria-label={title} className="grid min-w-0 gap-1"><h4 className="text-sm font-medium text-fg-secondary">{title}</h4><ul className="min-w-0 divide-y divide-border-subtle">{notes.map(note => <li key={note.id}>
    <button type="button" disabled={opening !== null} aria-busy={opening === note.id} onClick={() => onOpen(note.id)} className="flex min-h-11 w-full min-w-0 cursor-pointer items-center gap-2 rounded-lg py-1.5 text-start hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:cursor-not-allowed">
      <span className="grid min-w-0 flex-1"><bdi className="text-sm font-medium wrap-anywhere">{note.title}</bdi><Facts facts={[note.reference, note.source, note.notebook]} /></span><ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180" /></button></li>)}</ul></section>;
}
