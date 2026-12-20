"use client";

import { Ellipsis, MessageCircleQuestion, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { CommentaryMoveButtons } from "./commentary-order";
import { OtherAuthorEditDialog } from "./other-author-edit-dialog";
import { StudioActionForm, StudioEditor } from "./studio-editor";
import { focusInCommentaryPane } from "./commentary-pane-focus";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";

const menuItem = "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-start text-sm font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring";
type NoteEditor = Omit<ComponentProps<typeof StudioEditor>, "children" | "open" | "hideTrigger" | "onDismiss">;

export function CommentaryCard({ id, orderId, avatar, heading, body, replies, deleteAction, editor, opinionHref }: {
  id: string;
  orderId: number;
  avatar: ReactNode;
  heading: ReactNode;
  body: ReactNode;
  replies: ReactNode;
  deleteAction?: { action: NoteEditor["action"]; verse: number };
  editor?: NoteEditor;
  /** Only set when 2nd Opinion ships and this note/project is eligible. */
  opinionHref?: string;
}) {
  const [open, setOpen] = useState(false);
  const [confirmEdit, setConfirmEdit] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const control = useRef<HTMLButtonElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const popupId = useId();
  const deleteTitle = useId();
  const deleting = useRef<HTMLDialogElement>(null);
  const cancelDelete = useRef<HTMLButtonElement>(null);
  function closeDelete() {
    setConfirmDelete(false);
    requestAnimationFrame(() => focusInCommentaryPane(control.current));
  }
  useEffect(() => {
    if (!confirmDelete) return;
    const dialog = deleting.current;
    if (!dialog) return;
    dialog.showModal();
    cancelDelete.current?.focus({ preventScroll: true });
    return () => { if (dialog.open) dialog.close(); };
  }, [confirmDelete]);

  useLayoutEffect(() => {
    if (!open) return;
    const menu = popup.current;
    const trigger = control.current;
    const surface = menu?.closest<HTMLElement>(".studio-commentary-surface");
    if (!menu || !trigger || !surface) return;
    const pane = surface.getBoundingClientRect();
    const header = surface.querySelector<HTMLElement>(":scope > div > div.sticky");
    const triggerRect = trigger.getBoundingClientRect();
    const above = triggerRect.top - Math.max(pane.top, header?.getBoundingClientRect().bottom ?? pane.top);
    const below = Math.min(pane.bottom, window.innerHeight) - triggerRect.bottom;
    if (below < menu.offsetHeight + 8 && above > below) {
      menu.style.top = "auto";
      menu.style.bottom = "calc(100% + .25rem)";
      menu.style.marginTop = "0";
    }
    focusInCommentaryPane(menu.querySelector("button:not([disabled]), a[href]"), menu);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function dismiss(event: Event) {
      if (event.target instanceof Node && !wrap.current?.contains(event.target)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setOpen(false);
      focusInCommentaryPane(control.current);
    }
    document.addEventListener("focusin", dismiss);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape, true);
    };
  }, [open]);

  return <article id={id} tabIndex={-1} className="grid min-w-0 gap-2 rounded-2xl bg-md-dialog ring-1 ring-border-subtle px-3 pb-2 pt-1.5 sm:px-4">
    <header className="flex min-w-0 items-center justify-between gap-2">
      {avatar}
      <div className="flex shrink-0 items-center"><CommentaryMoveButtons id={orderId} />
      {(editor || deleteAction || opinionHref) && <div ref={wrap} className="relative shrink-0">
        <button ref={control} type="button" aria-label="Commentary options" title="Commentary options" aria-haspopup="dialog" aria-controls={popupId} aria-expanded={open}
          className="inline-flex size-11 items-center justify-center rounded-full text-fg-secondary-elevated hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"
          onClick={() => setOpen(value => !value)}><Ellipsis aria-hidden="true" className="size-5" /></button>
        {open && <div ref={popup} id={popupId} role="dialog" aria-label="Commentary actions"
          className="absolute end-0 top-full z-20 mt-1 grid w-52 max-w-[75vw] gap-1 rounded-2xl bg-md-dialog ring-1 ring-border-subtle p-1.5 shadow-lg">
          {editor && <button type="button" className={menuItem} onClick={() => { setOpen(false); if (editor.adminEditConfirmed) setConfirmEdit(true); else setEditing(true); }}>
            <Pencil aria-hidden="true" className="size-4 shrink-0" /> Edit commentary
          </button>}
          {opinionHref && <Link href={opinionHref} className={menuItem} onClick={() => setOpen(false)}>
            <MessageCircleQuestion aria-hidden="true" className="size-4 shrink-0" /> Get a 2nd Opinion
          </Link>}
          {deleteAction && <button type="button" className={menuItem} onClick={() => {
            setOpen(false);
            setConfirmDelete(true);
          }}><Trash2 aria-hidden="true" className="size-4 shrink-0" /> Delete commentary</button>}
        </div>}
      </div>}</div>
    </header>
    {confirmDelete && deleteAction && <dialog ref={deleting} aria-labelledby={deleteTitle}
      className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl bg-md-dialog p-6 text-fg-primary shadow-xl backdrop:bg-scrim/50"
      onCancel={event => { event.preventDefault(); closeDelete(); }}>
      <h2 id={deleteTitle} className="mb-2 text-xl font-semibold">Delete commentary?</h2>
      <p className="mb-5 text-sm leading-6 text-fg-secondary">This removes the commentary and its replies.</p>
      <StudioActionForm action={deleteAction.action} onSaved={() => setConfirmDelete(false)}>
        <input type="hidden" name="op" value="delete" />
        <input type="hidden" name="verse" value={deleteAction.verse} />
        <input type="hidden" name="entry" value={orderId} />
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={accountSecondaryButtonClass} ref={cancelDelete} onClick={closeDelete}>Cancel</button>
          <button type="submit" className={`${accountSecondaryButtonClass} text-status-error`}>Delete commentary</button>
        </div>
      </StudioActionForm>
    </dialog>}
    {confirmEdit && <OtherAuthorEditDialog kind="commentary"
      onCancel={() => { setConfirmEdit(false); requestAnimationFrame(() => focusInCommentaryPane(control.current)); }}
      onContinue={() => { setConfirmEdit(false); setEditing(true); }} />}
    {heading}
    {editing && editor ? <StudioEditor {...editor} open hideTrigger onDismiss={() => {
      setEditing(false);
      requestAnimationFrame(() => focusInCommentaryPane(control.current));
    }} /> : body}
    {replies}
  </article>;
}
