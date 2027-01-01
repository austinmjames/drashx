"use client";
import type { Editor } from "@tiptap/react";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { NEWER_SOURCES_OFFERED, type CitationRecord } from "@/lib/citation-records";
import { formatSources } from "@/lib/source-formatting";
import { showActionToast } from "./action-toast";
import { editorToolClass } from "./editor-chrome";
import { CitationPicker } from "./citation-picker";
import { SelectMenu } from "./select-menu";
import { semanticIcons } from "./semantic-icons";

const styleKey = "drashx:footnote-citation-style";
type FootnoteStyle = "author-date" | "sbl";
const savedStyle = (): FootnoteStyle => { try { return localStorage.getItem(styleKey) === "sbl" ? "sbl" : "author-date"; } catch { return "author-date"; } };

/** A project's sources, read when asked for. `href` is where they are added. */
export type ProjectSources = { load: () => Promise<{ records?: CitationRecord[]; error?: string }>; href: string };

/** Puts a source from the project into the text at the cursor (#156): short in running text, in full in a footnote, where SBL writes its note with italics. */
export function CitationInsert({ editor, sources, full = false, disabled }: { editor: Editor | null; sources: ProjectSources; full?: boolean; disabled?: boolean }) {
  const [records, setRecords] = useState<CitationRecord[] | null>(null), [pending, setPending] = useState(false), [style, setStyle] = useState<FootnoteStyle>("author-date");
  const button = useRef<HTMLButtonElement>(null);
  async function open() {
    if (pending) return;
    setPending(true);
    const result = await sources.load().catch(() => ({ error: "Your sources couldn’t be loaded." } as { error: string; records?: undefined }));
    setPending(false);
    if (!button.current?.isConnected) return;
    if (result.records) { button.current.focus({ preventScroll: true }); setStyle(savedStyle()); setRecords(result.records); }
    else showActionToast(result.error ?? "Your sources couldn’t be loaded.", "error", { action: { label: "Try again", onClick: () => { if (button.current?.isConnected) void open(); } } });
  }
  function insert(id: string) {
    const made = formatSources(records ?? [], full ? style : "author-date").find(row => row.source.id === id);
    setRecords(null);
    if (!made || !editor || editor.isDestroyed) return;
    // After the selection, so selected words are never replaced.
    const at = editor.state.selection.to, before = editor.state.doc.textBetween(Math.max(0, at - 1), at, "\n", " ");
    const runs = full ? made.note ?? [{ text: made.reference }] : [{ text: made.inText }], italic = editor.schema.marks.italic;
    if (before && !/\s/u.test(before)) runs.unshift({ text: " " });
    editor.commands.insertContentAt(at, runs.map(run => ({ type: "text", text: run.text, ...(run.italic && italic ? { marks: [{ type: "italic" }] } : {}) })));
    // The picker hands focus back to the button as it closes. Writing continues in the text.
    requestAnimationFrame(() => { if (!editor.isDestroyed) editor.commands.focus(); });
  }
  return <>
    <button ref={button} type="button" aria-label="Cite a source" title="Cite a source" aria-haspopup="dialog" aria-busy={pending} disabled={disabled || !editor}
      className={editorToolClass} onMouseDown={event => event.preventDefault()} onClick={() => void open()}><semanticIcons.cite aria-hidden="true" className="size-5" /></button>
    {/* Outside the editor's form, and its keys and changes stay out of the editor's own handlers. */}
    {records && createPortal(<div className="contents" onSubmit={event => event.stopPropagation()} onChange={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}>
      <CitationPicker open records={records} manageHref={sources.href} onSelect={insert} options={full && (NEWER_SOURCES_OFFERED || style === "sbl") && <SelectMenu quiet label="Citation style" value={style} options={[{ value: "author-date", label: "Author and date" }, { value: "sbl", label: "SBL" }]}
        onChange={value => { setStyle(value); try { localStorage.setItem(styleKey, value); } catch { /* Kept for this source only. */ } }} />} onCancel={() => setRecords(null)} />
    </div>, document.body)}
  </>;
}
