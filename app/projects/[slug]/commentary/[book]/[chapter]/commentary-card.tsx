"use client";

import { Ellipsis, MessageCircleQuestion, Pencil, Trash2, Globe, PencilLine, Share2 } from "lucide-react";
import Link from "next/link";
import {GuardedWorkspaceLink} from "@/app/components/guarded-workspace-link";
import { PublishedWorkShareDialog } from "@/app/components/published-work-share";
import { useId, useLayoutEffect, useRef, useState, useTransition, type ComponentProps, type ReactNode } from "react";
import { commentaryFrameClass } from "@/app/components/commentary-card-frame";
import { CommentaryMoveButtons } from "./commentary-order";
import { OtherAuthorEditDialog } from "./other-author-edit-dialog";
import { StudioActionForm } from "./studio-action-form";
import { StudioEditor } from "./studio-editor";
import type { startSuggestion } from "./suggestion-actions";
import { showActionToast } from "@/app/components/action-toast";
import { PendingIndicator } from "@/app/components/pending-indicator";
import { focusInCommentaryPane } from "./commentary-pane-focus";
import { actionButtonClass } from "@/app/components/action-button";
import { anchoredSurfaceClass } from "@/app/components/dialog-surface";
import { ModalDialog } from "@/app/components/modal-dialog";
import type {PublicationMenuLabel,PublicationMenuResult} from "@/lib/public-work-publication";

const menuItem = "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-start text-sm font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring";
type NoteEditor = Omit<ComponentProps<typeof StudioEditor>, "children" | "open" | "hideTrigger" | "onDismiss">;
type SuggestionStart = NonNullable<Awaited<ReturnType<typeof startSuggestion>>>;

export function CommentaryCard({ id, orderId, avatar, heading, body, replies, deleteAction, editor, suggest, suggestions, opinionHref, publication, linkShareHref, publishedShareUrl }: {
  id: string;
  orderId: number;
  avatar: ReactNode;
  heading: ReactNode;
  body: ReactNode;
  replies: ReactNode;
  deleteAction?: { action: NoteEditor["action"]; verse: number };
  editor?: NoteEditor;
  /** For a member who cannot change this note: the same editor, sent to its author as a suggestion. */
  suggest?: NoteEditor & { load: () => Promise<SuggestionStart | null> };
  suggestions?: ReactNode;
  /** Only set when 2nd Opinion ships and this note/project is eligible. */
  opinionHref?: string;
  publication?: {href:string;load:()=>Promise<PublicationMenuResult>};
  linkShareHref?: string;
  publishedShareUrl?: string;
}) {
  const [shareFallback,setShareFallback]=useState(false);
  const [open, setOpen] = useState(false);
  const [confirmEdit, setConfirmEdit] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const [suggesting, setSuggesting] = useState<SuggestionStart>();
  const [opening, startOpening] = useTransition();
  function openSuggestion() {
    closeActions(true);
    if (!suggest) return;
    startOpening(async () => {
      const start = await suggest.load().catch(() => null);
      if (start) setSuggesting(start);
      else showActionToast("The commentary could not be opened. Try again.", "error");
    });
  }
  const [publicationLabel,setPublicationLabel]=useState<PublicationMenuLabel|null>(null);
  const [publicationStatus,setPublicationStatus]=useState<"idle"|"checking"|"failed">("idle");
  const [showPublicationProgress,setShowPublicationProgress]=useState(false);
  const publicationRequest=useRef(0),publicationTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const control = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDialogElement>(null);
  const popupId = useId();
  const cancelDelete = useRef<HTMLButtonElement>(null);
  function closeDelete() {
    setConfirmDelete(false);
    requestAnimationFrame(() => focusInCommentaryPane(control.current));
  }
  function cancelPublicationRead(){
    publicationRequest.current++;
    if(publicationTimer.current!==null)clearTimeout(publicationTimer.current);
    publicationTimer.current=null;
  }
  function openActions(){
    cancelPublicationRead();
    setOpen(true);setPublicationLabel(null);setShowPublicationProgress(false);
    if(!publication){setPublicationStatus("idle");return;}
    setPublicationStatus("checking");
    const request=publicationRequest.current;
    publicationTimer.current=setTimeout(()=>{if(request===publicationRequest.current)setShowPublicationProgress(true);},200);
    void Promise.resolve().then(publication.load).then(result=>{
      if(request!==publicationRequest.current)return;
      if(publicationTimer.current!==null)clearTimeout(publicationTimer.current);
      publicationTimer.current=null;
      setShowPublicationProgress(false);
      setPublicationLabel(result.ok?result.label:null);
      setPublicationStatus(result.ok?"idle":"failed");
    }).catch(()=>{
      if(request!==publicationRequest.current)return;
      if(publicationTimer.current!==null)clearTimeout(publicationTimer.current);
      publicationTimer.current=null;setShowPublicationProgress(false);
      setPublicationStatus("failed");
    });
  }
  useLayoutEffect(()=>()=>cancelPublicationRead(),[]);
  function closeActions(restoreFocus = false) {
    cancelPublicationRead();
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
    menu.showModal();
    const position=()=>{
      if(!menu.open||!trigger.getClientRects().length)return;
      const anchor = trigger.getBoundingClientRect();
      const box = menu.getBoundingClientRect();
      const gap = 6, edge = 8;
      const viewportWidth = window.innerWidth, viewportHeight = window.innerHeight;
      const below = anchor.bottom + gap;
      const y = below + box.height <= viewportHeight - edge ? below : anchor.top - box.height - gap;
      const x=document.dir==="rtl"?anchor.left:anchor.right-box.width;
      menu.style.left = `${Math.max(edge, Math.min(x, viewportWidth - box.width - edge))}px`;
      menu.style.top = `${Math.max(edge, Math.min(y, viewportHeight - box.height - edge))}px`;
    };
    position();
    const resize=new ResizeObserver(position);
    resize.observe(menu);resize.observe(trigger);
    Array.from(menu.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]")).find(el=>el.getClientRects().length)?.focus({ preventScroll: true });
    return () => { resize.disconnect();if (menu.open) menu.close(); };
  }, [open]);

  useLayoutEffect(()=>{
    if(open&&publicationLabel&&document.activeElement===popup.current)popup.current?.querySelector<HTMLElement>("[data-commentary-publication-action]")?.focus({preventScroll:true});
  },[open,publicationLabel]);
  const hasMenu = Boolean(editor || suggest || deleteAction || opinionHref || publication || linkShareHref || publishedShareUrl);
  const otherActions=Boolean(editor||suggest||opinionHref||linkShareHref||publishedShareUrl||publicationLabel||publicationStatus!=="idle");
  return <article id={id} data-commentary-card tabIndex={-1} className={commentaryFrameClass}>
    <header className="flex min-w-0 items-center justify-between gap-2">
      {avatar}
      <div data-commentary-card-actions className="flex shrink-0 items-center"><CommentaryMoveButtons id={orderId} className={hasMenu ? "md:max-lg:hidden" : ""} />
      {hasMenu && <div className="shrink-0">
        <button ref={control} type="button" aria-label="Commentary options" title="Commentary options" aria-haspopup="dialog" aria-controls={popupId} aria-expanded={open}
          className="inline-flex size-11 items-center justify-center rounded-full text-fg-secondary-elevated hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"
          onClick={openActions}><Ellipsis aria-hidden="true" className="size-5" /></button>
        {open && <dialog ref={popup} id={popupId} aria-label="Commentary actions"
          className={"fixed inset-auto m-0 w-52 max-w-[calc(100vw-1rem)] max-h-[calc(100dvh-1rem)] p-0 "+anchoredSurfaceClass}
          onCancel={event => { event.preventDefault(); closeActions(true); }}
          onClick={event => { if (event.target === event.currentTarget) closeActions(true); }}>
          <div className="grid gap-1 p-1.5">
          <div className="hidden gap-1 md:max-lg:grid"><CommentaryMoveButtons id={orderId} menu={{ className: menuItem, onMove: () => closeActions(true) }} /></div>
          {editor && <button type="button" aria-label="Edit commentary" className={menuItem} onClick={() => { closeActions(); if (editor.adminEditConfirmed) setConfirmEdit(true); else setEditing(true); }}>
            <Pencil aria-hidden="true" className="size-4 shrink-0" /> Edit
          </button>}
          {suggest && <button type="button" className={menuItem} onClick={openSuggestion}>
            <PencilLine aria-hidden="true" className="size-4 shrink-0" /> Suggest an edit
          </button>}
          {publication&&publicationLabel&&<GuardedWorkspaceLink href={publication.href} prefetch={false} data-commentary-publication-action className={menuItem} onNavigate={closeForNavigation}><Globe aria-hidden="true" className="size-4 shrink-0"/>{publicationLabel}</GuardedWorkspaceLink>}
          {publication&&publicationStatus==="checking"&&<div className="flex min-h-11 items-center px-3 text-sm text-fg-secondary" role={showPublicationProgress?"status":undefined} aria-hidden={showPublicationProgress?undefined:true}>{showPublicationProgress?"Checking publication…":null}</div>}
          {publication&&publicationStatus==="failed"&&<p role="status" className="px-3 py-2 text-xs text-fg-secondary">Couldn’t check publication. Reopen to retry.</p>}
          {opinionHref && <Link href={opinionHref} className={menuItem} onClick={() => closeActions()}>
            <MessageCircleQuestion aria-hidden="true" className="size-4 shrink-0" /> Get a 2nd Opinion
          </Link>}
          {publishedShareUrl&&<button type="button" className={menuItem} onClick={()=>{closeActions();setShareFallback(true);}}><Share2 aria-hidden="true" className="size-4 shrink-0"/> Share commentary</button>}
          {linkShareHref&&<GuardedWorkspaceLink href={linkShareHref} prefetch={false} className={menuItem} onNavigate={closeForNavigation}><Share2 aria-hidden="true" className="size-4 shrink-0"/> {publishedShareUrl?"Manage share link":"Share commentary"}</GuardedWorkspaceLink>}
          {deleteAction && <div className={otherActions?"border-t border-border-subtle pt-1":undefined}><button type="button" aria-label="Delete commentary" className={menuItem+" text-status-error"} onClick={() => {
            closeActions();
            setConfirmDelete(true);
          }}><Trash2 aria-hidden="true" className="size-4 shrink-0" /> Delete</button></div>}
          {!otherActions&&!deleteAction&&<p className="px-3 py-2 text-sm text-fg-secondary">No publication action available.</p>}
          </div>
        </dialog>}
      </div>}</div>
    </header>
    {shareFallback&&publishedShareUrl&&<PublishedWorkShareDialog url={publishedShareUrl} onClose={()=>{setShareFallback(false);requestAnimationFrame(()=>focusInCommentaryPane(control.current));}}/>}
    {confirmDelete && deleteAction && <ModalDialog title="Delete commentary?" description="This removes the commentary and its replies." initialFocus={cancelDelete} onClose={closeDelete}>
      <StudioActionForm action={deleteAction.action} onSaved={() => setConfirmDelete(false)}>
        <input type="hidden" name="op" value="delete" />
        <input type="hidden" name="verse" value={deleteAction.verse} />
        <input type="hidden" name="entry" value={orderId} />
        <div className="flex flex-wrap justify-end gap-2 pt-2 pb-2">
          <button type="button" className={actionButtonClass("quiet")} ref={cancelDelete} onClick={closeDelete}>Cancel</button>
          <button type="submit" className={actionButtonClass("tonal")+" text-status-error"}>Delete commentary</button>
        </div>
      </StudioActionForm>
    </ModalDialog>}
    {confirmEdit && <OtherAuthorEditDialog kind="commentary"
      onCancel={() => { setConfirmEdit(false); requestAnimationFrame(() => focusInCommentaryPane(control.current)); }}
      onContinue={() => { setConfirmEdit(false); setEditing(true); }} />}
    {heading}
    {editing && editor ? <StudioEditor {...editor} open hideTrigger onDismiss={() => {
      setEditing(false);
      requestAnimationFrame(() => focusInCommentaryPane(control.current));
    }} /> : body}
    <div className="relative"><PendingIndicator active={opening} label="Opening the editor…" /></div>
    {suggesting && suggest && <StudioEditor {...suggest} {...suggesting} open hideTrigger onDismiss={() => {
      setSuggesting(undefined);
      requestAnimationFrame(() => focusInCommentaryPane(control.current));
    }} />}
    {suggestions}
    {replies}
  </article>;
}
