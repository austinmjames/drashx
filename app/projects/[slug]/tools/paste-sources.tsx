"use client";
import { useDeferredValue, useMemo, useState } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { inputClass, fieldClass } from "@/app/components/form-field";
import { FormLock } from "@/app/components/form-lock";
import { IconAction } from "@/app/components/icon-action";
import { StatusNotice } from "@/app/components/status-notice";
import { PASTE_LIMIT, readPastedCitations } from "@/lib/citation-import";
import type { CitationField, CitationRecord } from "@/lib/citation-records";

const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;
const names: Partial<Record<CitationField, string>> = { isbn: "ISBN", doi: "DOI", url: "web address", accessed: "date accessed", containerTitle: "book or journal title" };
const SHOWN = 5;
function Names({ items }: { items: readonly string[] }) {
  return <ul className="list-disc ps-5 text-sm wrap-anywhere">{items.slice(0, SHOWN).map((item, i) => <li key={i} dir="auto">{item}</li>)}{items.length > SHOWN && <li>{items.length - SHOWN} more</li>}</ul>;
}

/** Adds many sources at once from a reference manager. The text is read on this device; only the sources are saved. */
export function PasteSources({ existing, room, pending, error, onChange, onCancel, onSave }: { existing: readonly CitationRecord[]; /** How many more the list holds. */ room: number; pending: boolean; error: string; onChange: () => void; onCancel: () => void; onSave: (records: CitationRecord[]) => void }) {
  const [text, setText] = useState(""), [problem, setProblem] = useState(""), read = useDeferredValue(text);
  const found = useMemo(() => {
    const pasted = readPastedCitations(read), seen = new Set(existing.map(item => item.id));
    const fresh = pasted.records.filter(item => !seen.has(item.id) && seen.add(item.id));
    return { ...pasted, fresh, repeated: pasted.records.length - fresh.length };
  }, [read, existing]);
  const over = found.fresh.length > room, ready = read === text && found.fresh.length > 0 && !over;
  const summary = !read.trim() ? "" : !found.records.length && !found.skipped.length ? "No citations found. Copy them as BibTeX or RIS."
    : [count(found.fresh.length, "new source"), found.repeated && `${found.repeated.toLocaleString("en")} already in the list`].filter(Boolean).join(", ") + ".";
  const change = (value: string, trouble = "") => { setText(value); setProblem(trouble); onChange(); };
  async function choose(file: File | undefined) {
    if (!file) return;
    if (file.size > PASTE_LIMIT) return change("", "Choose a file under 1 MB.");
    try { change(await file.text()); } catch { change("", "This file could not be read."); }
  }
  return <form className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-3 sm:p-4" aria-label="Paste citations" onSubmit={event => { event.preventDefault(); if (ready && !pending) onSave(found.fresh); }}>
    <FormLock pending={pending}>
      <label className={fieldClass}><span>BibTeX or RIS</span>
        <textarea className={`${inputClass} font-mono`} dir="auto" rows={6} spellCheck={false} autoFocus maxLength={PASTE_LIMIT} value={text} aria-describedby="paste-help" onChange={event => change(event.target.value)} />
        <span id="paste-help" className="text-xs font-normal text-fg-secondary">Zotero, EndNote, Mendeley and most library catalogs can copy or export these.</span></label>
      <label className={fieldClass}><span>Or choose a file</span><input className={`${inputClass} file:me-2 file:rounded-full file:border-0 file:bg-md-secondary-container file:px-3 file:py-1.5 file:text-md-on-secondary-container`} type="file" accept=".bib,.bibtex,.ris,.txt" onChange={event => { void choose(event.target.files?.[0]); event.target.value = ""; }} /></label>
    </FormLock>
    <p role="status" className="text-sm font-medium empty:hidden">{summary}</p>
    {found.skipped.length > 0 && <div className="grid gap-1 text-sm"><p>{count(found.skipped.length, "entry", "entries")} cannot be added. Use Add source for {found.skipped.length === 1 ? "it" : "these"}:</p><Names items={found.skipped} /></div>}
    {found.dropped.length > 0 && <div className="grid gap-1 text-sm"><p>These details are not valid and will be left out:</p><Names items={found.dropped.map(({ title, fields }) => `${title}: ${fields.map(field => names[field] ?? field).join(", ")}`)} /></div>}
    {over && <StatusNotice tone="warning">{room > 0 ? `This list has room for ${count(room, "more source")}. Paste fewer at a time.` : "This list is full. Delete sources you no longer need first."}</StatusNotice>}
    {(problem || error) && <StatusNotice tone="error">{problem || error}</StatusNotice>}
    <div className="flex flex-wrap justify-end gap-2">
      <button type="button" className={actionButtonClass("quiet")} disabled={pending} onClick={onCancel}>Cancel</button>
      <IconAction action="save" label={ready ? `Add ${count(found.fresh.length, "source")}` : "Add sources"} pending={pending} idle={!ready} />
    </div>
  </form>;
}
