"use client";

import { IconAction } from "@/app/components/icon-action";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { EditorState } from "@tiptap/pm/state";
import { ChevronDown, Pencil, Italic, Trash2 } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState } from "react";
import {useActionConfirmation} from "./action-confirmation";
import {showActionToast} from "./action-toast";
import { CitationInsert, type ProjectSources } from "./citation-insert";
import { dialogSurfaceClass } from "./dialog-surface";
import { accountControlClass, accountSecondaryButtonClass } from "./account-fields";
import { FootnoteText } from "./footnote-text";
import { footnoteEditorDocument, serializeFootnoteDocument } from "@/lib/footnote-format";
import { footnoteEntries, newFootnoteKey } from "./manuscript-footnote-node";
import { footnoteBodyLimit, footnoteLimit, footnoteNode, readFootnoteBody, removeConfirmedUnlinkedFootnote, type UnlinkedFootnote } from "@/lib/manuscript-footnotes";

type Target = { insertAt: number } | { key: string } | { unlinked: number };
const listIcon = "inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-50";
type Unlinked = UnlinkedFootnote;
const footnoteExtensions = [StarterKit.configure({
  blockquote:false,bold:false,bulletList:false,code:false,codeBlock:false,heading:false,
  horizontalRule:false,link:false,listItem:false,listKeymap:false,orderedList:false,strike:false,underline:false,
})];
export function ManuscriptFootnoteControls({ editor, icon, buttonClass, disabled, unlinked = [], changeUnlinked, confirmUnlinkedRemoval, sources, render }:{
  editor: Editor | null; icon: React.ReactNode; buttonClass: string; disabled?: boolean;
  sources?: ProjectSources;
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
  const returnTo = useRef<HTMLElement | null>(null);
  const resumeEditor = useRef(false);
  const [target, setTarget] = useState<Target>({ insertAt: 1 });
  const footnoteEditor = useEditor({
    immediatelyRender:false,
    extensions:footnoteExtensions,
    enableInputRules:false,
    enablePasteRules:false,
    editorProps:{attributes:{
      role:"textbox","aria-label":"Footnote text","aria-multiline":"true",
      class:`${accountControlClass} min-h-32 py-2 font-normal whitespace-pre-wrap break-words`,
      dir:"auto",
    }},
  });
  const draft = useEditorState({editor:footnoteEditor,selector:({editor})=>({
    body:editor ? serializeFootnoteDocument(editor.getJSON()) : "",
    italic:editor?.isActive("italic") ?? false,
  })});
  const body = draft?.body ?? "";
  const current = useEditorState({editor,selector:({editor})=>editor?.state.doc});
  const notes = footnoteEntries(current ?? editor?.state.doc);
  function open(next: Target, text: string, trigger: HTMLElement) {
    returnTo.current = trigger;
    resumeEditor.current = false;
    setTarget(next);
    if (!footnoteEditor) return;
    // This editor is reused by different footnote dialogs. A fresh state
    // prevents Undo from recalling another note's content after switching.
    footnoteEditor.view.updateState(EditorState.create({
      schema:footnoteEditor.schema,
      doc:footnoteEditor.schema.nodeFromJSON(footnoteEditorDocument(text)),
      plugins:footnoteEditor.state.plugins,
    }));
    footnoteEditor.view.dispatch(footnoteEditor.state.tr);
    dialog.current?.showModal();
    requestAnimationFrame(() => footnoteEditor.commands.focus("end"));
  }
  function save() {
    const value = readFootnoteBody(footnoteEditor && serializeFootnoteDocument(footnoteEditor.getJSON()));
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
    disabled={disabled || !editor || !footnoteEditor || notes.length + unlinked.length >= footnoteLimit}
    className={buttonClass} onMouseDown={event=>event.preventDefault()}
    onClick={event=>editor && open({insertAt:editor.state.selection.to},"",event.currentTarget)}>{icon}</button>;
  const list = notes.length + unlinked.length > 0 ? <details className="group">
    <summary className={`${accountSecondaryButtonClass} w-fit cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
      Footnotes ({notes.length + unlinked.length})<ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180" />
    </summary>
    <ol className="mt-2 grid gap-2">
      {notes.map(note=><li key={note.key} className="flex min-w-0 items-start gap-2 rounded-xl bg-surface-elevated p-2">
        <span className="pt-2 font-mono">{`{${note.number}}`}</span>
        <p className="min-w-0 flex-1 whitespace-pre-wrap break-words pt-2 text-sm"><FootnoteText body={note.body}/></p>
        <button type="button" disabled={disabled} aria-label={`Edit footnote ${note.number}`} title="Edit footnote"
          className={listIcon} onClick={event=>open({key:note.key},note.body,event.currentTarget)}><Pencil aria-hidden="true" className="size-4"/></button>
        <button type="button" disabled={disabled} aria-label={`Delete footnote ${note.number}`} title="Delete footnote"
          className={listIcon} onClick={()=>{
            const hit = footnoteEntries(editor?.state.doc).find(item=>item.key===note.key);
            if (hit && editor) editor.view.dispatch(editor.state.tr.delete(hit.pos,hit.pos+hit.size));
          }}><Trash2 aria-hidden="true" className="size-4"/></button>
      </li>)}
    </ol>
    {!!unlinked.length && <div className="mt-2 grid gap-2"><p className="text-sm">Unlinked footnotes from an earlier version</p>
      {unlinked.map(row=><div key={row.sort_order} className="flex min-w-0 items-start gap-2 rounded-xl bg-surface-elevated p-2">
        <p className="min-w-0 flex-1 whitespace-pre-wrap break-words pt-2 text-sm"><FootnoteText body={row.body}/></p>
        <button type="button" disabled={disabled} aria-label={`Edit unlinked footnote ${row.sort_order}`} title="Edit unlinked footnote"
          className={listIcon} onClick={event=>open({unlinked:row.sort_order},row.body,event.currentTarget)}><Pencil aria-hidden="true" className="size-4"/></button>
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
      onKeyDownCapture={event=>{if(event.key==="Escape"&&event.target instanceof Node&&dialog.current?.contains(event.target)){event.preventDefault();event.stopPropagation();dialog.current?.close();}}}
      onClose={()=>{if (resumeEditor.current) editor?.commands.focus();else returnTo.current?.focus({preventScroll:true});}}
      className={dialogSurfaceClass + " m-auto w-[min(32rem,calc(100%-2rem))] max-h-[85dvh] overflow-auto p-5"}>
      <div className="grid gap-3">
        <h2 id={id} className="text-lg font-semibold">{"insertAt" in target ? "Add footnote" : "Edit footnote"}</h2>
        <div className="grid gap-1">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Footnote text</span>
            <span className="flex items-center">
            {sources&&<CitationInsert editor={footnoteEditor} sources={sources} full disabled={disabled} className={listIcon}/>}
            <button type="button" aria-label="Italic" aria-pressed={draft?.italic ?? false} title="Italic"
              className={`${listIcon} ${draft?.italic ? "bg-md-secondary-container text-md-on-secondary-container" : ""}`}
              onMouseDown={event=>event.preventDefault()}
              disabled={disabled||!footnoteEditor}
              onClick={()=>footnoteEditor?.chain().focus().toggleItalic().run()}><Italic aria-hidden="true" className="size-5"/></button>
            </span>
          </div>
          <EditorContent editor={footnoteEditor}/>
          {body.length > footnoteBodyLimit && <p role="alert" className="text-sm text-status-error">This footnote is too long. Shorten the text or formatting.</p>}
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={accountSecondaryButtonClass} onClick={()=>dialog.current?.close()}>Cancel</button>
          <IconAction type="button" action="save" label="Save footnote" disabled={!body.trim() || body.length > footnoteBodyLimit || disabled} onClick={save} />
        </div>
      </div>
    </dialog>{confirmationDialog}</>;
}
