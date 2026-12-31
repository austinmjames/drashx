"use client";
import type { Editor } from "@tiptap/react";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { CitationRecord } from "@/lib/citation-records";
import { formatSources } from "@/lib/source-formatting";
import { showActionToast } from "./action-toast";
import { editorToolClass } from "./editor-chrome";
import { CitationPicker } from "./citation-picker";
import { semanticIcons } from "./semantic-icons";

/** A project's sources, read when asked for. `href` is where they are added. */
export type ProjectSources = { load: () => Promise<{ records?: CitationRecord[]; error?: string }>; href: string };

/** Puts a source from the project into the text at the cursor (#156): short in running text, in full in a footnote. */
export function CitationInsert({ editor, sources, full = false, disabled }: { editor: Editor | null; sources: ProjectSources; full?: boolean; disabled?: boolean }) {
  const [records, setRecords] = useState<CitationRecord[] | null>(null), [pending, setPending] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  async function open() {
    if (pending) return;
    setPending(true);
    const result = await sources.load().catch(() => ({ error: "Your sources couldn’t be loaded." } as { error: string; records?: undefined }));
    setPending(false);
    if (!button.current?.isConnected) return;
    if (result.records) { button.current.focus({ preventScroll: true }); setRecords(result.records); }
    else showActionToast(result.error ?? "Your sources couldn’t be loaded.", "error", { action: { label: "Try again", onClick: () => { if (button.current?.isConnected) void open(); } } });
  }
  function insert(id: string) {
    const made = formatSources(records ?? [], "author-date").find(row => row.source.id === id);
    setRecords(null);
    if (!made || !editor || editor.isDestroyed) return;
    // After the selection, so selected words are never replaced.
    const at = editor.state.selection.to, before = editor.state.doc.textBetween(Math.max(0, at - 1), at, "\n", " ");
    const text = `${before && !/\s/u.test(before) ? " " : ""}${full ? made.reference : made.inText}`;
    editor.commands.insertContentAt(at, { type: "text", text });
    // The picker hands focus back to the button as it closes. Writing continues in the text.
    requestAnimationFrame(() => { if (!editor.isDestroyed) editor.commands.focus(); });
  }
  return <>
    <button ref={button} type="button" aria-label="Cite a source" title="Cite a source" aria-haspopup="dialog" aria-busy={pending} disabled={disabled || !editor}
      className={editorToolClass} onMouseDown={event => event.preventDefault()} onClick={() => void open()}><semanticIcons.cite aria-hidden="true" className="size-5" /></button>
    {/* Outside the editor's form, and its keys and changes stay out of the editor's own handlers. */}
    {records && createPortal(<div className="contents" onSubmit={event => event.stopPropagation()} onChange={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}>
      <CitationPicker open records={records} manageHref={sources.href} onSelect={insert} onCancel={() => setRecords(null)} />
    </div>, document.body)}
  </>;
}
