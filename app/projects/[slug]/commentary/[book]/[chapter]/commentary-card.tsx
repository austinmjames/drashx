"use client";

import { Ellipsis, MessageCircleQuestion, Pencil, Trash2, Globe, Share2 } from "lucide-react";
import Link from "next/link";
import {GuardedWorkspaceLink} from "@/app/components/guarded-workspace-link";
import { PublishedWorkShareDialog } from "@/app/components/published-work-share";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { commentaryFrameClass } from "@/app/components/commentary-card-frame";
import { CommentaryMoveButtons } from "./commentary-order";
import { OtherAuthorEditDialog } from "./other-author-edit-dialog";
import { StudioActionForm, StudioEditor } from "./studio-editor";
import { focusInCommentaryPane } from "./commentary-pane-focus";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";

const menuItem = "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-start text-sm font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring";
type NoteEditor = Omit<ComponentProps<typeof StudioEditor>, "children" | "open" | "hideTrigger" | "onDismiss">;

export function CommentaryCard({ id, orderId, avatar, heading, body, replies, deleteAction, editor, opinionHref, publicationHref, linkShareHref, publishedShareUrl }: {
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
  publicationHref?: string;
  linkShareHref?: string;
  publishedShareUrl?: string;
}) {
  const [shareFallback,setShareFallback]=useState(false);
  const [open, setOpen] = useState(false);
  const [confirmEdit, setConfirmEdit] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const control = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDialogElement>(null);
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

  function closeActions(restoreFocus = false) {
    popup.current?.close();
    setOpen(false);
    if (restoreFocus) requestAnimationFrame(() => focusInCommentaryPane(control.current));
  }

  function closeForNavigation(){const readerSheet=control.current?.closest<HTMLDialogElement>("dialog");closeActions();if(readerSheet?.open)readerSheet.close();}

  useLayoutEffect(() => {
    if (!open) return;
    const menu = popup.current;
    const trigger = control.current;
    if (!menu || !trigger) return;
    // A native dialog is in the browser’s top layer, outside the pane’s
    // clipping and stacking contexts. Do not dismiss before an action’s
    // click on a focus or pointer-down event.
    const anchor = trigger.getBoundingClientRect();
    menu.showModal();
    const box = menu.getBoundingClientRect();
    const gap = 6, edge = 8;
    const viewportWidth = window.innerWidth, viewportHeight = window.innerHeight;
    const below = anchor.bottom + gap;
    const y = below + box.height <= viewportHeight - edge ? below : anchor.top - box.height - gap;
    menu.style.left = `${Math.max(edge, Math.min(anchor.right - box.width, viewportWidth - box.width - edge))}px`;
    menu.style.top = `${Math.max(edge, Math.min(y, viewportHeight - box.height - edge))}px`;
    menu.querySelector<HTMLElement>("button:not([disabled]), a[href]")?.focus({ preventScroll: true });
    return () => { if (menu.open) menu.close(); };
  }, [open]);

  const hasMenu = Boolean(editor || deleteAction || opinionHref || publicationHref || linkShareHref || publishedShareUrl);
  return <article id={id} data-commentary-card tabIndex={-1} className={commentaryFrameClass}>
    <header className="flex min-w-0 items-center justify-between gap-2">
      {avatar}
      <div data-commentary-card-actions className="flex shrink-0 items-center"><CommentaryMoveButtons id={orderId} className={hasMenu ? "md:max-lg:hidden" : ""} />
      {hasMenu && <div className="shrink-0">
        <button ref={control} type="button" aria-label="Commentary options" title="Commentary options" aria-haspopup="dialog" aria-controls={popupId} aria-expanded={open}
          className="inline-flex size-11 items-center justify-center rounded-full text-fg-secondary-elevated hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"
          onClick={() => setOpen(true)}><Ellipsis aria-hidden="true" className="size-5" /></button>
        {open && <dialog ref={popup} id={popupId} aria-label="Commentary actions"
          className="fixed inset-auto m-0 w-52 max-w-[calc(100vw-1rem)] max-h-[calc(100dvh-1rem)] overflow-auto rounded-2xl bg-md-dialog p-0 text-fg-primary shadow-lg ring-1 ring-border-subtle backdrop:bg-transparent"
          onCancel={event => { event.preventDefault(); closeActions(true); }}
          onClick={event => { if (event.target === event.currentTarget) closeActions(true); }}>
          <div className="grid gap-1 p-1.5">
          <div className="hidden gap-1 md:max-lg:grid"><CommentaryMoveButtons id={orderId} menu={{ className: menuItem, onMove: () => closeActions(true) }} /></div>
          {editor && <button type="button" className={menuItem} onClick={() => { closeActions(); if (editor.adminEditConfirmed) setConfirmEdit(true); else setEditing(true); }}>
            <Pencil aria-hidden="true" className="size-4 shrink-0" /> Edit commentary
          </button>}
          {opinionHref && <Link href={opinionHref} className={menuItem} onClick={() => closeActions()}>
            <MessageCircleQuestion aria-hidden="true" className="size-4 shrink-0" /> Get a 2nd Opinion
          </Link>}
          {publishedShareUrl&&<button type="button" className={menuItem} onClick={()=>{closeActions();setShareFallback(true);}}><Share2 aria-hidden="true" className="size-4 shrink-0"/> Share commentary</button>}
          {linkShareHref&&<GuardedWorkspaceLink href={linkShareHref} prefetch={false} className={menuItem} onNavigate={closeForNavigation}><Share2 aria-hidden="true" className="size-4 shrink-0"/> {publishedShareUrl?"Manage share link":"Share commentary"}</GuardedWorkspaceLink>}
          {publicationHref&&<GuardedWorkspaceLink href={publicationHref} prefetch={false} className={menuItem} onNavigate={closeForNavigation}><Globe aria-hidden="true" className="size-4 shrink-0"/> Review publication</GuardedWorkspaceLink>}
          {deleteAction && <button type="button" className={menuItem} onClick={() => {
            closeActions();
            setConfirmDelete(true);
          }}><Trash2 aria-hidden="true" className="size-4 shrink-0" /> Delete commentary</button>}
          </div>
        </dialog>}
      </div>}</div>
    </header>
    {shareFallback&&publishedShareUrl&&<PublishedWorkShareDialog url={publishedShareUrl} onClose={()=>{setShareFallback(false);requestAnimationFrame(()=>focusInCommentaryPane(control.current));}}/>}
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
