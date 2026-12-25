"use client";
// Claude (#156): controlled citation picker over records the caller has already been allowed to see.
// It fetches and stores nothing. The caller owns `open` and receives the chosen record id.

import { X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { searchCitations, type CitationFilter } from "@/lib/citation-picker";
import { missingCitationFields, type CitationKind, type CitationRecord } from "@/lib/citation-records";
import { actionButtonClass } from "./action-button";
import { dialogSurfaceClass } from "./dialog-surface";
import { semanticIcons } from "./semantic-icons";
import { SelectMenu } from "./select-menu";

const KINDS: Record<CitationKind, string> = { book: "Book", article: "Article", web: "Web page" };
const FIELDS: Record<string, string> = { authors: "author", publisher: "publisher", year: "year", containerTitle: "journal", url: "web address", accessed: "access date" };

type Props = { records: readonly CitationRecord[]; selectedId?: string; manageHref?: string; onSelect: (id: string) => void; onCancel: () => void };

export function CitationPicker({ open, ...props }: Props & { open: boolean }) {
  return open ? <CitationPickerDialog {...props} /> : null;
}

function CitationPickerDialog({ records, selectedId, manageHref, onSelect, onCancel }: Props) {
  const dialog = useRef<HTMLDialogElement>(null), input = useRef<HTMLInputElement>(null);
  const id = useId();
  const [query, setQuery] = useState(""), [kind, setKind] = useState<CitationFilter>("all"), [choice, setChoice] = useState(selectedId ?? "");
  const results = searchCitations(records, query, kind);
  // Never confirm a record the user cannot currently see.
  const selectable = results.some(record => record.id === choice);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const element = dialog.current;
    element?.showModal();
    input.current?.focus({ preventScroll: true });
    return () => {
      if (element?.open) element.close();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  return <dialog ref={dialog} aria-labelledby={id} onCancel={event => { event.preventDefault(); onCancel(); }} onClick={event => { if (event.target === event.currentTarget) onCancel(); }}
    className={`fixed inset-0 m-auto max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-xl overflow-hidden ${dialogSurfaceClass}`}>
    <form className="flex max-h-[calc(100dvh-1rem)] min-w-0 flex-col gap-2 p-3 sm:p-5" onSubmit={event => { event.preventDefault(); if (selectable) onSelect(choice); }}>
      <header className="flex items-center justify-between gap-2">
        <h2 id={id} className="min-w-0 text-lg font-semibold">Choose a source</h2>
        <button type="button" className={actionButtonClass("quiet", true)} aria-label="Close source picker" onClick={onCancel}><X className="size-5" aria-hidden="true" /></button>
      </header>
      <div className="flex min-w-0 flex-wrap gap-2">
        <label className="flex min-w-0 flex-[1_1_12rem] items-center gap-2 rounded-xl border border-border-control bg-surface ps-3 focus-within:ring-1 focus-within:ring-focus-ring">
          <semanticIcons.search className="size-4 shrink-0 text-fg-secondary" aria-hidden="true" />
          {/* Enter in the search box must not confirm a source. */}
          <input ref={input} aria-label="Search by title or author" dir="auto" value={query} maxLength={120} autoComplete="off" spellCheck={false} onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === "Enter") event.preventDefault(); }} className="min-h-11 min-w-0 flex-1 rounded-xl bg-transparent pe-3 text-base outline-none" />
        </label>
        <SelectMenu quiet label="Source type" value={kind} onChange={setKind} options={[{ value: "all", label: "All types" }, { value: "book", label: "Books" }, { value: "article", label: "Articles" }, { value: "web", label: "Web pages" }]} />
      </div>
      <p role="status" className="text-xs text-fg-secondary">{!records.length ? "No sources yet." : !results.length ? "No sources match." : `${results.length} ${results.length === 1 ? "source" : "sources"}`}</p>
      {!records.length && manageHref && <a href={manageHref} target="_blank" className={`${actionButtonClass("tonal")} w-fit`}>Add a source<span className="sr-only"> (opens in a new tab)</span></a>}
      <div role="radiogroup" aria-label="Sources" className="dx-scroll flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain">
        {results.map(record => {
          const missing = missingCitationFields(record);
          return <label key={record.id} className="flex min-h-11 min-w-0 shrink-0 cursor-pointer items-start gap-3 rounded-xl p-2 hover:bg-md-surface-high has-checked:bg-md-surface-high has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-focus-ring">
            <input type="radio" name={`${id}-source`} value={record.id} checked={choice === record.id} onChange={() => setChoice(record.id)} className="mt-1 size-5 shrink-0" />
            <span className="grid min-w-0 flex-1 gap-0.5 wrap-anywhere">
              <span dir="auto" className="text-base font-medium">{record.title}</span>
              {record.authors.length > 0 && <span dir="auto" className="text-sm text-fg-secondary">{record.authors.join("; ")}</span>}
              <span className="text-xs text-fg-secondary">{KINDS[record.kind]}{record.year !== undefined ? `, ${record.year}` : ""}</span>
              {missing.length > 0 && <span className="text-xs font-medium">Incomplete: missing {missing.map(field => FIELDS[field] ?? field).join(", ")}</span>}
            </span>
          </label>;
        })}
      </div>
      <footer className="flex shrink-0 justify-end gap-2 border-t border-border-subtle pt-2">
        <button type="button" className={actionButtonClass("quiet")} onClick={onCancel}>Cancel</button>
        <button type="submit" className={actionButtonClass("primary")} disabled={!selectable}>Use source</button>
      </footer>
    </form>
  </dialog>;
}
