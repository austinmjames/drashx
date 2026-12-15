"use client";

import { Node as EditorNode, type JSONContent } from "@tiptap/core";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Braces, ChevronDown, FilePenLine, Italic, List, Maximize2, Minimize2, Pencil, Save, Settings, Underline, X } from "lucide-react";
import { useEffect, useId, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { accountButtonClass, accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { Skeleton } from "@/app/components/skeleton";
import { showActionToast } from "@/app/components/action-toast";
import { StatusNotice } from "@/app/components/status-notice";
import { studioEditorDocument, type StudioFootnote } from "@/lib/studio-document";
import type { CommentaryNode } from "@/lib/commentary-document";
import type { StudioResult } from "./studio-actions";

type Action = (data: FormData) => Promise<StudioResult>;
const FootnoteReference = EditorNode.create({
  name: "footnoteReference",
  group: "inline",
  inline: true,
  atom: true,
  addAttributes() {
    return { number: { default: 1, parseHTML: e => Number(e.getAttribute("data-footnote")) } };
  },
  parseHTML() { return [{ tag: "span[data-footnote]" }]; },
  renderText({ node }) { return `{${node.attrs.number}}`; },
  renderHTML({ node }) {
    return ["span", { "data-footnote": node.attrs.number, class: "mx-0.5 whitespace-nowrap rounded bg-surface-elevated px-1 font-mono text-sm" }, `{${node.attrs.number}}`];
  },
});
const extensions = [StarterKit.configure({
  blockquote: false, code: false, codeBlock: false, heading: false, horizontalRule: false,
  orderedList: false, strike: false, link: false, hardBreak: false,
}), FootnoteReference];

export function StudioActionForm({ action, children, confirm, reset = false, closeOnSave = false, className }: {
  action: Action; children: ReactNode; confirm?: string; reset?: boolean; closeOnSave?: boolean; className?: string;
}) {
  const [state, setState] = useState<StudioResult>();
  const [pending, transition] = useTransition();
  const router = useRouter();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (confirm && !window.confirm(confirm)) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setState(undefined);
    transition(async () => {
      try {
        const result = await action(data);
        if (result.ok) {
          if (reset) form.reset();
          if (closeOnSave) { const details = form.closest("details"); details?.removeAttribute("open"); details?.querySelector("summary")?.focus(); }
          showActionToast(result.message);
          router.refresh();
        } else setState(result);
      } catch { setState({ ok: false, message: "The change could not be saved. Try again." }); }
    });
  }
  return <form onSubmit={submit} className={className}>
    <fieldset disabled={pending} className="grid min-w-0 gap-2">{children}</fieldset>
    {state && !state.ok && <div className="mt-2"><StatusNotice tone="error">{state.message}</StatusNotice></div>}
  </form>;
}

type EditorProps = { action: Action; verse: number; op: "translation" | "commentary"; title?: string;
  entry?: number; document?: CommentaryNode; value?: string; style?: string; end?: number;
  footnotes: StudioFootnote[]; label: string; open?: boolean; edited?: boolean; hideTrigger?: boolean; onDismiss?: (result?: StudioResult) => void };

export function StudioEditor({ children, ...props }: EditorProps & { children?: ReactNode }) {
  const [expanded, setExpanded] = useState(Boolean(props.open));
  const [opened, setOpened] = useState(Boolean(props.open));
  const [fullPanel, setFullPanel] = useState(false);
  const [state, setState] = useState<StudioResult>();
  const trigger = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const translation = props.op === "translation";

  useEffect(() => {
    if (!expanded && restoreFocus.current) {
      restoreFocus.current = false;
      trigger.current?.focus({ preventScroll: true });
    }
  }, [expanded]);

  function close(value?: StudioResult) {
    if (translation) restoreFocus.current = true;
    setExpanded(false);
    setFullPanel(false);
    props.onDismiss?.(value);
  }

  function toggle() {
    setState(undefined);
    setOpened(true);
    setExpanded(!expanded);
  }

  function result(value: StudioResult) {
    if (value.ok) {
      showActionToast(value.message);
      setState(undefined);
      setOpened(false);
      close(value);
    } else setState(value);
  }

  return <div className="min-w-0">
    {!props.hideTrigger && (translation ? !expanded && <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-1">
      {children}
      <button ref={trigger} type="button" aria-label={props.label} title={props.label}
        className="inline-flex size-11 items-center justify-center rounded-full text-fg-secondary-elevated hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-focus-ring"
        onClick={toggle}>
        <Pencil aria-hidden="true" className="size-4" strokeWidth={1.5} />
      </button>
    </div> : <button type="button" aria-expanded={expanded} aria-label={props.label} title={props.label}
      className={`${accountSecondaryButtonClass} w-fit ${props.entry != null ? "min-w-11 px-0" : ""}`} onClick={toggle}>
      {props.entry != null ? <Pencil aria-hidden="true" className="size-4" /> : <><FilePenLine aria-hidden="true" className="size-4 shrink-0" />
        {props.label}<ChevronDown aria-hidden="true" className={`size-4 ${expanded ? "rotate-180" : ""}`} /></>}
    </button>)}
    {opened && (!translation || expanded) && <div hidden={!expanded} data-verse-action
      data-studio-expanded-editor={fullPanel ? "" : undefined}
      role={fullPanel ? "region" : undefined} aria-label={fullPanel ? "Expanded commentary editor" : undefined}
      className={fullPanel ? "p-3 sm:p-4" : undefined}
      onKeyDown={event => { if (fullPanel && event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setFullPanel(false); } }}>
      <StudioEditorForm {...props} fullPanel={fullPanel} toggleFullPanel={() => setFullPanel(value => !value)}
        onResult={result} onCancel={translation || props.hideTrigger || fullPanel ? () => { setState(undefined); setOpened(false); close(); } : undefined} />
      {state && <div className="my-2"><StatusNotice tone="error">{state.message}</StatusNotice></div>}
    </div>}
  </div>;
}

function StudioEditorForm({ action, verse, op, title, entry, document, value, style, end, footnotes, edited, hideTrigger, fullPanel, toggleFullPanel, onResult, onCancel }:
  EditorProps & { fullPanel: boolean; toggleFullPanel: () => void; onResult: (result: StudioResult) => void; onCancel?: () => void }) {
  const translation = op === "translation";
  const [pending, transition] = useTransition();
  const [text, setText] = useState(value ?? "");
  const [noteType, setNoteType] = useState(style ?? "lemma");
  const commentaryLabel = useId();
  const advanced = useRef<HTMLDetailsElement>(null);
  const [notes, setNotes] = useState(footnotes);
  const textBox = useRef<HTMLTextAreaElement>(null);
  const titleBox = useRef<HTMLInputElement>(null);
  const router = useRouter();
  useEffect(() => {
    if (translation) textBox.current?.focus({ preventScroll: true });
    else if (hideTrigger) titleBox.current?.focus({ preventScroll: true });
  }, [hideTrigger, translation]);

  const editor = useEditor({
    extensions, immediatelyRender: false, editable: !translation,
    content: document ? studioEditorDocument(document) as JSONContent : undefined,
    editorProps: { attributes: { role: "textbox", "aria-labelledby": commentaryLabel, "aria-multiline": "true",
      class: `${accountControlClass} min-h-32 py-3 [overflow-wrap:anywhere] [&_ul]:list-disc [&_ul]:ps-5 [&_p+p]:mt-2` } },
  }, [commentaryLabel, translation]);
  const formats = useEditorState({ editor, selector: ({ editor }) => ({
    bold: Boolean(editor?.isActive("bold")), italic: Boolean(editor?.isActive("italic")),
    underline: Boolean(editor?.isActive("underline")), list: Boolean(editor?.isActive("bulletList")),
  }) });
  const tools = [
    { label: "Bold", icon: Bold, active: formats?.bold, toggle: () => editor?.chain().focus().toggleBold().run() },
    { label: "Italic", icon: Italic, active: formats?.italic, toggle: () => editor?.chain().focus().toggleItalic().run() },
    { label: "Underline", icon: Underline, active: formats?.underline, toggle: () => editor?.chain().focus().toggleUnderline().run() },
    { label: "Bulleted list", icon: List, active: formats?.list, toggle: () => editor?.chain().focus().toggleBulletList().run() },
  ];

  function addFootnote() {
    const used = [...notes.map(n => n.sort_order), ...Array.from(text.matchAll(/\{\{fn:(\d{1,4})\}\}/g), m => Number(m[1])),
      ...Array.from((editor?.getText() ?? "").matchAll(/\{(\d{1,4})\}/g), m => Number(m[1]))];
    const number = Math.max(0, ...used) + 1;
    if (number > 9999 || notes.length >= 100) return;
    if (translation) {
      const marker = `{{fn:${number}}}`;
      const field = textBox.current;
      const at = field?.selectionEnd ?? text.length;
      setText(text.slice(0, at) + marker + text.slice(at));
      requestAnimationFrame(() => field?.setSelectionRange(at + marker.length, at + marker.length));
    } else if (editor) {
      editor.chain().focus(editor.state.selection.to)
        .insertContent({ type: "footnoteReference", attrs: { number } }).run();
    }
    setNotes(previous => [...previous, { sort_order: number, body: "" }]);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    data.set("op", op);
    data.set("verse", String(verse));
    if (entry != null) data.set("entry", String(entry));
    data.set("footnotes", JSON.stringify(notes));
    if (!translation) data.set("document", JSON.stringify(editor?.getJSON() ?? {}));
    transition(async () => {
      try {
        const result = await action(data);
        onResult(result);
        if (result.ok) router.refresh();
      } catch { onResult({ ok: false, message: "The change could not be saved. Try again." }); }
    });
  }

  const ExpandIcon = fullPanel ? Minimize2 : Maximize2;
  const expandLabel = fullPanel ? "Restore editor size" : "Expand commentary editor";
  const footnoteButton = <button type="button" title="Add footnote" className={`${accountSecondaryButtonClass} w-fit ${translation ? "" : "px-3"}`} disabled={!translation && !editor}
    onMouseDown={event => event.preventDefault()} onClick={addFootnote}><Braces aria-hidden="true" className="size-4" /> Add footnote</button>;

  return <>
      <form onSubmit={submit} className={translation || fullPanel ? "grid min-w-0 gap-3" : "mt-2 grid min-w-0 gap-3 rounded-2xl border border-border-strong bg-surface p-3"}>
        <fieldset disabled={pending} className="grid min-w-0 gap-3">
          {translation ? (
            <label className="grid gap-1 text-sm font-medium">English translation
              <textarea ref={textBox} name="translation" rows={4} maxLength={20000} required value={text}
                onChange={e => setText(e.target.value)} className={`${accountControlClass} scripture-en py-2`} />
            </label>
          ) : <>
            <div data-commentary-toolbar aria-label="Formatting controls" role="group" className={`sticky z-10 flex flex-wrap items-center gap-1 rounded-2xl bg-md-dialog p-1 ${fullPanel ? "top-0" : "top-16 md:top-4"}`}>
              {tools.map(({ label: name, icon: FormatIcon, active, toggle }) =>
                <button key={name} type="button" disabled={!editor} aria-label={name} aria-pressed={active ?? false} title={name}
                  className={`${accountSecondaryButtonClass} min-w-12 px-0 aria-pressed:bg-md-primary aria-pressed:text-md-on-primary`}
                  onMouseDown={event => event.preventDefault()} onClick={toggle}><FormatIcon aria-hidden="true" className="size-4" /></button>)}
              {footnoteButton}
              <button type="button" aria-label={expandLabel} title={expandLabel} aria-pressed={fullPanel}
                className={`${accountSecondaryButtonClass} ms-auto min-w-12 px-0`}
                onMouseDown={event => event.preventDefault()} onClick={toggleFullPanel}><ExpandIcon aria-hidden="true" className="size-4" /></button>
            </div>
            <label className="grid gap-1 text-sm font-medium">Title
              <input ref={titleBox} name="title" maxLength={200} defaultValue={title} required={noteType === "callout"}
                placeholder={noteType === "callout" ? "Required for callouts" : "Optional"} className={accountControlClass} />
            </label>
            <span id={commentaryLabel} className="text-sm font-medium">Commentary</span>
            {editor ? <EditorContent editor={editor} className={`min-w-0 ${fullPanel ? "[&_.tiptap]:min-h-[44dvh]" : ""}`} /> : <Skeleton className="h-32 w-full" />}
          </>}
          {translation && footnoteButton}
          {notes.map(note => (
            <label key={note.sort_order} className="grid gap-1 rounded-xl bg-surface-elevated p-2 text-sm font-medium">
              <span>Footnote <span className="rounded bg-surface px-1 font-mono">{`{${note.sort_order}}`}</span></span>
              <textarea rows={2} required maxLength={12000} className={`${accountControlClass} py-2`} value={note.body}
                onChange={e => setNotes(rows => rows.map(item => item.sort_order === note.sort_order ? { ...item, body: e.target.value } : item))} />
            </label>
          ))}
          {!translation && <details ref={advanced} className="group">
            <summary className={`${accountSecondaryButtonClass} w-fit cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
              <Settings aria-hidden="true" className="size-4" strokeWidth={1.5} /> Advanced
              <ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180" strokeWidth={1.5} />
            </summary>
            <div className="mt-2 grid min-w-0 gap-2 rounded-xl bg-surface-elevated p-2 sm:grid-cols-2">
              <label className="grid min-w-0 gap-1 text-sm font-medium">Type
                <span className="relative w-fit max-w-full">
                  <select name="style" value={noteType} onChange={event => setNoteType(event.target.value)}
                    className={`${accountControlClass} w-auto max-w-full appearance-none rounded-full ps-3 pe-9 text-sm`}>
                    <option value="lemma">Default</option><option value="note">Boxed</option><option value="callout">Callout</option>
                  </select>
                  <ChevronDown aria-hidden="true" className="pointer-events-none absolute end-3 top-1/2 size-3.5 -translate-y-1/2" strokeWidth={1.5} />
                </span>
              </label>
              <label className="grid min-w-0 gap-1 text-sm font-medium">Ending verse
                <input name="end" type="number" min={1} defaultValue={end} placeholder="Optional"
                  className={accountControlClass} onInvalid={() => { if (advanced.current) advanced.current.open = true; }} />
              </label>
            </div>
          </details>}
          <div className={`flex flex-wrap gap-2 ${fullPanel ? "sticky bottom-0 z-10 bg-md-dialog py-2" : ""}`}>
            <button type="submit" className={`${accountButtonClass} w-fit`} disabled={!translation && !editor}>
              <Save aria-hidden="true" className="size-4" /> {translation ? "Save translation" : "Save commentary"}
            </button>
            {onCancel && <button type="button" className={accountSecondaryButtonClass} onClick={onCancel}>
              <X aria-hidden="true" className="size-4" /> Cancel
            </button>}
          </div>
        </fieldset>
      </form>
      {translation && edited && <StudioActionForm action={action} confirm="Reset this verse to the base English translation?" className="mt-2">
        <input type="hidden" name="op" value="reset-translation" />
        <input type="hidden" name="verse" value={verse} />
        <button type="submit" className={`${accountSecondaryButtonClass} w-fit`}>Reset to base English</button>
      </StudioActionForm>}
  </>;
}
