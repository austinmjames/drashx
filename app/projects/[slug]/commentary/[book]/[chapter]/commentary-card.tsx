"use client";

import { Ellipsis, MessageCircleQuestion, Pencil } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { CommentaryMoveButtons } from "./commentary-order";
import { OtherAuthorEditDialog } from "./other-author-edit-dialog";
import { StudioEditor } from "./studio-editor";

const menuItem = "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-start text-sm font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring";
type NoteEditor = Omit<ComponentProps<typeof StudioEditor>, "children" | "open" | "hideTrigger" | "onDismiss">;

export function CommentaryCard({ id, orderId, avatar, heading, body, replies, actions, editor, opinionHref }: {
  id: string;
  orderId: number;
  avatar: ReactNode;
  heading: ReactNode;
  body: ReactNode;
  replies: ReactNode;
  actions?: ReactNode;
  editor?: NoteEditor;
  /** Only set when 2nd Opinion ships and this note/project is eligible. */
  opinionHref?: string;
}) {
  const [open, setOpen] = useState(false);
  const [confirmEdit, setConfirmEdit] = useState(false);
  const [editing, setEditing] = useState(false);
  const control = useRef<HTMLButtonElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const popupId = useId();

  useEffect(() => {
    if (!open) return;
    popup.current?.querySelector<HTMLElement>("button:not([disabled]), a[href]")?.focus();
    function dismiss(event: Event) {
      if (event.target instanceof Node && !wrap.current?.contains(event.target)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setOpen(false);
      control.current?.focus();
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
      {(editor || actions || opinionHref) && <div ref={wrap} className="relative shrink-0">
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
          {actions}
        </div>}
      </div>}</div>
    </header>
    {confirmEdit && <OtherAuthorEditDialog kind="commentary"
      onCancel={() => { setConfirmEdit(false); requestAnimationFrame(() => control.current?.focus()); }}
      onContinue={() => { setConfirmEdit(false); setEditing(true); }} />}
    {heading}
    {editing && editor ? <StudioEditor {...editor} open hideTrigger onDismiss={() => {
      setEditing(false);
      requestAnimationFrame(() => control.current?.focus());
    }} /> : body}
    {replies}
  </article>;
}
