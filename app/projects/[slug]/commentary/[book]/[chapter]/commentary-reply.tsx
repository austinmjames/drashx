"use client";
import { WritingScopeNotice } from "@/app/components/writing-scope-notice";
import { IconAction } from "@/app/components/icon-action";
import {IdentityCardTrigger,IdentityMentionText} from "@/app/components/identity-card-provider";

import { Check, Ellipsis, Pencil, Reply, Trash2, X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { anchoredSurfaceClass } from "@/app/components/dialog-surface";
import { focusInCommentaryPane } from "./commentary-pane-focus";
import { OtherAuthorEditDialog } from "./other-author-edit-dialog";
import { StudioActionForm } from "./studio-action-form";
import { ResolvedPill, unresolveConfirmation } from "@/app/components/reply-sections";
import { MentionTextarea } from "./mention-textarea";
import type { MentionTarget } from "@/lib/personal-review";
import { ReplySlot } from "@/app/components/reply-slot";
import { useReplyTarget } from "./reply-thread-composer";
import type { StudioResult } from "./studio-actions";

const iconButton = "inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-secondary-elevated hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring";
const menuItem = "flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-start text-sm font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring";

export function CommentaryReply({ avatar, time, body, resolved, canEdit, canDelete, canResolve, adminEdit, verse, entry, reply, action, mentionTargets=[], mentionCandidates=[], targetLabel, parentLabel, nested=false, canReply=false, inheritedResolution=false }: {
  avatar: ReactNode; time?: ReactNode; body: string; resolved: boolean; canEdit: boolean; canDelete: boolean; canResolve: boolean; adminEdit: boolean;
  targetLabel?:string; parentLabel?:string; nested?:boolean; canReply?:boolean; inheritedResolution?:boolean;
  verse: number; entry: number; reply: number; mentionTargets?:readonly MentionTarget[]; mentionCandidates?:readonly MentionTarget[]; action: (form: FormData) => Promise<StudioResult>;
}) {
  const thread=useReplyTarget();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmEdit, setConfirmEdit] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const popupId = useId(), scopeId=useId();

  function fields(op: string) {
    return <><input type="hidden" name="op" value={op} /><input type="hidden" name="verse" value={verse} />
      <input type="hidden" name="entry" value={entry} /><input type="hidden" name="reply" value={reply} /></>;
  }
  function closeMenu(restore = false) {
    popup.current?.close();
    setOpen(false);
    if (restore) requestAnimationFrame(() => focusInCommentaryPane(trigger.current));
  }
  function closeEdit() {
    setEditing(false);
    requestAnimationFrame(() => focusInCommentaryPane(trigger.current));
  }
  useEffect(() => { if (editing) focusInCommentaryPane(input.current); }, [editing]);
  useLayoutEffect(() => {
    if (!open || !trigger.current || !popup.current) return;
    const anchor = trigger.current.getBoundingClientRect(), menu = popup.current;
    menu.showModal();
    const box = menu.getBoundingClientRect(), edge = 8, gap = 6;
    const below = anchor.bottom + gap;
    const y = below + box.height <= innerHeight - edge ? below : anchor.top - box.height - gap;
    menu.style.left = `${Math.max(edge, Math.min(anchor.right - box.width, innerWidth - box.width - edge))}px`;
    menu.style.top = `${Math.max(edge, Math.min(y, innerHeight - box.height - edge))}px`;
    menu.querySelector<HTMLElement>("button:not(:disabled)")?.focus({ preventScroll: true });
    return () => { if (menu.open) menu.close(); };
  }, [open]);

  return <li data-commentary-reply={reply} tabIndex={-1} className={`grid min-w-0 gap-1 border-b border-border-subtle py-1 last:border-b-0 ${nested?"ms-4 border-s ps-2":""}`} data-nested-reply={nested?"true":undefined}>
    <div className="flex min-w-0 items-center justify-between gap-1">
      <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">{avatar}{time}</div>
      <div className="flex shrink-0 items-center">
        {thread&&canReply&&targetLabel&&<button type="button" data-reply-action="hover" disabled={thread.pending} aria-label={`Reply to ${targetLabel}`} title={`Reply to ${targetLabel}`} className={iconButton} onClick={event=>thread.choose({id:reply,label:targetLabel},event.currentTarget)}><Reply aria-hidden="true" className="size-4"/></button>}
        {canResolve ? <StudioActionForm key={resolved ? "resolved" : "open"} action={action} confirm={resolved ? unresolveConfirmation : undefined}>
          {fields("resolve-reply")}
          <input type="hidden" name="resolution" value={resolved ? "reopen" : "resolve"} />
          {resolved ? <ResolvedPill button type="submit" /> : <button type="submit" data-reply-action="hover" className={iconButton} aria-label="Resolve reply" title="Resolve reply"><Check aria-hidden="true" className="size-4" /></button>}
        </StudioActionForm> : resolved && !inheritedResolution ? <ResolvedPill /> : null}
        {(canEdit || canDelete) && <button ref={trigger} type="button" data-reply-action="hover" aria-expanded={open} aria-haspopup="dialog" aria-controls={popupId}
          aria-label="Reply options" title="Reply options" className={iconButton} onClick={() => setOpen(true)}><Ellipsis aria-hidden="true" className="size-5" /></button>}
      </div>
    </div>
    {parentLabel&&<p className="ms-10 text-xs text-fg-secondary wrap-anywhere">Reply to <IdentityCardTrigger inline username={parentLabel}>{parentLabel}</IdentityCardTrigger></p>}
    {editing ? <StudioActionForm action={action} onSaved={closeEdit} className="ms-10 min-w-0">
      {fields("edit-reply")}
      {adminEdit && <input type="hidden" name="adminEditConfirmed" value="1" />}
      <WritingScopeNotice kind="discussion" id={scopeId}/><div className="grid min-w-0 gap-1 text-sm"><span>Reply text</span>{mentionCandidates.length?<MentionTextarea label="Reply text" rows={3} initialBody={body} initialTargets={mentionTargets} candidates={mentionCandidates} inputRef={input} descriptionId={scopeId}/>:<textarea ref={input} name="comment" rows={3} required maxLength={4000} defaultValue={body} aria-label="Reply text" aria-describedby={scopeId} className={`${accountControlClass} resize-y py-2`} />}</div>
      <div className="flex flex-wrap gap-1">
        <IconAction action="save" label="Save reply" />
        <button className={accountSecondaryButtonClass} type="button" onClick={closeEdit}><X aria-hidden="true" className="size-4" /> Cancel</button>
      </div>
    </StudioActionForm> : <p className="ms-10 whitespace-pre-wrap wrap-anywhere text-sm"><IdentityMentionText body={body} candidates={mentionCandidates} stored={mentionTargets}/></p>}
    {thread&&canReply&&targetLabel&&<ReplySlot {...thread.place} active={thread.target?.id===reply} className={nested?"":"ms-4 border-s border-border-subtle ps-2"}/>}
    {open && <dialog ref={popup} id={popupId} aria-label="Reply actions"
      className={"fixed inset-auto m-0 w-44 max-w-[calc(100vw-1rem)] max-h-[calc(100dvh-1rem)] p-1.5 "+anchoredSurfaceClass}
      onCancel={event => { event.preventDefault(); closeMenu(true); }} onClick={event => { if (event.target === event.currentTarget) closeMenu(true); }}>
      <div className="grid gap-1">
        {canEdit && <button type="button" className={menuItem} onClick={() => { closeMenu(); if (adminEdit) setConfirmEdit(true); else setEditing(true); }}>
          <Pencil aria-hidden="true" className="size-4" /> Edit reply
        </button>}
        {canDelete && <StudioActionForm action={action} confirm="Delete this reply?" onSaved={() => closeMenu()}>
          {fields("delete-reply")}
          <button type="submit" className={`${menuItem} text-status-error`}><Trash2 aria-hidden="true" className="size-4" /> Delete reply</button>
        </StudioActionForm>}
      </div>
    </dialog>}
    {confirmEdit && <OtherAuthorEditDialog kind="reply" onCancel={() => { setConfirmEdit(false); requestAnimationFrame(() => focusInCommentaryPane(trigger.current)); }}
      onContinue={() => { setConfirmEdit(false); setEditing(true); }} />}
  </li>;
}
