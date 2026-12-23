"use client";

import { useEditorState, type Editor } from "@tiptap/react";
import { ChevronDown, FilePenLine, Trash2 } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState } from "react";
import {useActionConfirmation} from "./action-confirmation";
import {showActionToast} from "./action-toast";
import { accountButtonClass, accountControlClass, accountSecondaryButtonClass } from "./account-fields";
import { footnoteEntries, newFootnoteKey } from "./manuscript-footnote-node";
import { footnoteBodyLimit, footnoteLimit, footnoteNode, readFootnoteBody, removeConfirmedUnlinkedFootnote, type UnlinkedFootnote } from "@/lib/manuscript-footnotes";

type Target = { insertAt: number } | { key: string } | { unlinked: number };
const listIcon = "inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-50";
type Unlinked = UnlinkedFootnote;
export function ManuscriptFootnoteControls({ editor, icon, buttonClass, disabled, unlinked = [], changeUnlinked, confirmUnlinkedRemoval, render }:{
  editor: Editor | null; icon: React.ReactNode; buttonClass: string; disabled?: boolean;
  unlinked?: Unlinked[]; changeUnlinked?: (rows: Unlinked[]) => void;
  confirmUnlinkedRemoval?: (apply: () => void) => void;
  render: (controls: { button: React.ReactNode; list: React.ReactNode }) => React.ReactNode;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const {confirm,confirmationDialog}=useActionConfirmation();
  const latestUnlinked=useRef({unlinked,changeUnlinked,disabled,editor});
  useLayoutEffect(()=>{latestUnlinked.current={unlinked,changeUnlinked,disabled,editor};},[unlinked,changeUnlinked,disabled,editor]);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  const resumeEditor = useRef(false);
  const [target, setTarget] = useState<Target>({ insertAt: 1 });
  const [body, setBody] = useState("");
  const current = useEditorState({editor,selector:({editor})=>editor?.state.doc});
  const notes = footnoteEntries(current ?? editor?.state.doc);
  function open(next: Target, text: string, trigger: HTMLElement) {
    returnTo.current = trigger;
    resumeEditor.current = false;
    setTarget(next);
    setBody(text);
    dialog.current?.showModal();
    requestAnimationFrame(() => textarea.current?.focus());
  }
  function save() {
    const value = readFootnoteBody(body);
    if (!value || !editor) return;
    if ("insertAt" in target) {
      const to = Math.min(target.insertAt, editor.state.doc.content.size);
      if (!editor.commands.insertContentAt(to,{type:footnoteNode,attrs:{key:newFootnoteKey(),body:value}})) return;
      resumeEditor.current = true;
    } else if ("key" in target) {
      const hit = footnoteEntries(editor.state.doc).find(note=>note.key===target.key);
      if (!hit) return;
      const node = editor.state.doc.nodeAt(hit.pos)!;
      editor.view.dispatch(editor.state.tr.setNodeMarkup(hit.pos, undefined, {...node.attrs,body:value}));
    } else {
      changeUnlinked?.(unlinked.map(row => row.sort_order === target.unlinked ? {...row,body:value} : row));
    }
    dialog.current?.close();
  }
  const button = <button ref={addButton} type="button" aria-label="Add footnote" aria-haspopup="dialog"
    disabled={disabled || !editor || notes.length + unlinked.length >= footnoteLimit}
    className={buttonClass} onMouseDown={event=>event.preventDefault()}
    onClick={event=>editor && open({insertAt:editor.state.selection.to},"",event.currentTarget)}>{icon}</button>;
  const list = notes.length + unlinked.length > 0 ? <details className="group">
    <summary className={`${accountSecondaryButtonClass} w-fit cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
      Footnotes ({notes.length + unlinked.length})<ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180" />
    </summary>
    <ol className="mt-2 grid gap-2">
      {notes.map(note=><li key={note.key} className="flex min-w-0 items-start gap-2 rounded-xl bg-surface-elevated p-2">
        <span className="pt-2 font-mono">{`{${note.number}}`}</span>
        <p className="min-w-0 flex-1 whitespace-pre-wrap break-words pt-2 text-sm">{note.body}</p>
        <button type="button" disabled={disabled} aria-label={`Edit footnote ${note.number}`} title="Edit footnote"
          className={listIcon} onClick={event=>open({key:note.key},note.body,event.currentTarget)}><FilePenLine aria-hidden="true" className="size-4"/></button>
        <button type="button" disabled={disabled} aria-label={`Delete footnote ${note.number}`} title="Delete footnote"
          className={listIcon} onClick={()=>{
            const hit = footnoteEntries(editor?.state.doc).find(item=>item.key===note.key);
            if (hit && editor) editor.view.dispatch(editor.state.tr.delete(hit.pos,hit.pos+hit.size));
          }}><Trash2 aria-hidden="true" className="size-4"/></button>
      </li>)}
    </ol>
    {!!unlinked.length && <div className="mt-2 grid gap-2"><p className="text-sm">Unlinked footnotes from an earlier version</p>
      {unlinked.map(row=><div key={row.sort_order} className="flex min-w-0 items-start gap-2 rounded-xl bg-surface-elevated p-2">
        <p className="min-w-0 flex-1 whitespace-pre-wrap break-words pt-2 text-sm">{row.body}</p>
        <button type="button" disabled={disabled} aria-label={`Edit unlinked footnote ${row.sort_order}`} title="Edit unlinked footnote"
          className={listIcon} onClick={event=>open({unlinked:row.sort_order},row.body,event.currentTarget)}><FilePenLine aria-hidden="true" className="size-4"/></button>
        <button type="button" disabled={disabled} aria-label={`Delete unlinked footnote ${row.sort_order}`} title="Delete unlinked footnote"
          className={listIcon} onClick={async event=>{
            const trigger=event.currentTarget;
            const restoreFocus=()=>requestAnimationFrame(()=>{
              if(trigger.isConnected&&!trigger.disabled){trigger.focus({preventScroll:true});return;}
              if(addButton.current?.isConnected&&!addButton.current.disabled){addButton.current.focus({preventScroll:true});return;}
              const currentEditor=latestUnlinked.current.editor;
              if(currentEditor&&!currentEditor.isDestroyed)currentEditor.commands.focus(null,{scrollIntoView:false});
            });
            const apply=()=>{
              // Confirmation can outlive the render that opened it. Never
              // delete a replacement row or resurrect other removed notes.
              const current=latestUnlinked.current;
              const remaining=removeConfirmedUnlinkedFootnote(current.unlinked,row);
              if(current.disabled||!current.changeUnlinked||current.editor!==editor||!remaining){showActionToast("The footnote changed. Reopen the list and try again.","error");restoreFocus();return;}
              current.changeUnlinked(remaining);
              if(!confirmUnlinkedRemoval)restoreFocus();
            };
            if(confirmUnlinkedRemoval)confirmUnlinkedRemoval(apply);
            else if(await confirm({title:"Delete this footnote?",description:"This removes the unlinked footnote from the draft. The saved text is unchanged until you save.",action:"Delete",destructive:true},trigger))apply();
          }}><Trash2 aria-hidden="true" className="size-4"/></button>
      </div>)}
    </div>}
  </details> : null;
  return <>{render({button,list})}
    <dialog ref={dialog} aria-labelledby={id}
      onKeyDown={event=>{if(event.key==="Escape") event.stopPropagation();}}
      onClose={()=>{if (resumeEditor.current) editor?.commands.focus();else returnTo.current?.focus({preventScroll:true});}}
      className="m-auto w-[min(32rem,calc(100%-2rem))] max-h-[85dvh] overflow-auto rounded-2xl border border-border-control bg-md-dialog p-5 text-fg-primary backdrop:bg-black/50">
      <div className="grid gap-3">
        <h2 id={id} className="text-lg font-semibold">{"insertAt" in target ? "Add footnote" : "Edit footnote"}</h2>
        <label className="grid gap-1 text-sm font-medium">Footnote text
          <textarea ref={textarea} rows={4} maxLength={footnoteBodyLimit} value={body} onChange={event=>setBody(event.target.value)}
            className={`${accountControlClass} py-2`}/></label>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={accountSecondaryButtonClass} onClick={()=>dialog.current?.close()}>Cancel</button>
          <button type="button" className={accountButtonClass} disabled={!body.trim() || disabled} onClick={save}>Save footnote</button>
        </div>
      </div>
    </dialog>{confirmationDialog}</>;
}
