"use client";

import { Check, Filter, Library, ListChecks, Plus, Search, Trash2, X } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";
import type { BookChoiceNode } from "@/app/projects/new/project-book-taxonomy";
import {
  displayExportBook, exportBookGroups, EXPORT_BOOK_FILTERS,
  type ExportBookCoverage, type ExportBookFilter,
} from "@/lib/export-book-picker";
import type { ReaderNaming } from "@/lib/reader-names";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring";
const panel = "min-w-0 rounded-xl border border-border-subtle bg-surface p-2.5";
const iconButton = `inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-secondary hover:bg-md-surface-high disabled:opacity-40 ${focus}`;
const clearButton = `inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-fg-secondary hover:bg-md-surface-high ${focus}`;

export function ExportBookSelection({ roots, books, coverage, naming, ids, onChange }: {
  roots: BookChoiceNode[]; books: { id: number; slug: string; title: string }[];
  coverage: ExportBookCoverage | null; naming: ReaderNaming;
  ids: number[]; onChange: (ids: number[]) => void;
}) {
  const uid = useId();
  const search = useRef<HTMLInputElement>(null);
  const remove = useRef<HTMLUListElement>(null);
  const [filter, setFilter] = useState<ExportBookFilter>("worked");
  const [query, setQuery] = useState("");
  const activeFilter = coverage ? filter : "all";
  const groups = useMemo(() => exportBookGroups(roots, books, naming, activeFilter, coverage, query),
    [roots, books, naming, activeFilter, coverage, query]);
  const selected = new Set(ids);
  const chosen = books.filter(book => selected.has(book.id));
  const total = groups.reduce((count, group) => count + group.books.length, 0);

  function removeSelected(id: number, index: number) {
    onChange(ids.filter(item => item !== id));
    requestAnimationFrame(() => {
      const controls = remove.current?.querySelectorAll<HTMLButtonElement>("button");
      (controls?.[Math.min(index, controls.length - 1)] ?? search.current)?.focus({ preventScroll: true });
    });
  }

  return <div className="grid min-w-0 items-start gap-3 md:grid-cols-2">
    <section aria-labelledby={`${uid}-available`} className={panel}>
      <div className="mb-2 flex min-h-11 flex-wrap items-center justify-between gap-x-2">
        <h3 id={`${uid}-available`} className="flex items-center gap-2 text-sm font-semibold">
          <Library aria-hidden="true" className="size-4 shrink-0" /> Book picker
        </h3>
        <label className="flex max-w-full items-center gap-1.5 rounded-lg border border-border-control bg-canvas ps-2 text-fg-secondary focus-within:ring-2 focus-within:ring-focus-ring">
          <Filter aria-hidden="true" className="size-4 shrink-0" />
          <span className="sr-only">Filter available books</span>
          <select className="dx-select-filter min-h-11 max-w-full rounded-e-lg bg-transparent pe-1 text-sm text-fg-primary focus:outline-none"
            value={activeFilter} aria-describedby={`${uid}-filter-help`}
            onChange={event => setFilter(event.target.value as ExportBookFilter)}>
            {EXPORT_BOOK_FILTERS.filter(option => coverage || option.value === "all").map(option =>
              <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
      </div>
      <p className="sr-only" id={`${uid}-filter-help`}>Edited means books with commentary or translation edits in this project.</p>
      <label className="mb-2 flex min-w-0 items-center gap-2 rounded-lg border border-border-control bg-canvas px-2.5 text-fg-secondary focus-within:ring-2 focus-within:ring-focus-ring">
        <Search aria-hidden="true" className="size-4 shrink-0" />
        <span className="sr-only">Find a book</span>
        <input ref={search} type="search" value={query} placeholder="Find a book"
          onChange={event => setQuery(event.target.value)}
          className="min-h-11 min-w-0 flex-1 bg-transparent text-base text-fg-primary outline-none sm:text-sm" />
      </label>
      {!coverage && <p className="px-2 pb-2 text-xs text-fg-secondary">Project coverage couldn’t be loaded. Showing all books.</p>}
      <span role="status" className="sr-only">{total} {total === 1 ? "book" : "books"} found</span>
      {total ? <div className="max-h-[19rem] space-y-1 overflow-y-auto overscroll-contain p-0.5">
        {groups.map(group => <div key={group.key}>
          <h4 className="px-2 pt-1.5 text-xs font-medium text-fg-secondary">{group.title}</h4>
          <ul>
            {group.books.map(book => {
              const name = displayExportBook(book, naming);
              const picked = selected.has(book.id);
              const label = `${picked ? "Remove" : "Add"} ${name}`;
              return <li key={book.id}>
                <button type="button" title={label} aria-label={label}
                  className={`flex min-h-11 w-full min-w-0 items-center gap-2 rounded-lg px-2 text-start text-sm hover:bg-md-surface-high disabled:opacity-40 ${focus}${picked ? " bg-md-secondary-container text-md-on-secondary-container" : ""}`}
                  onClick={() => onChange(picked ? ids.filter(id => id !== book.id) : [...ids, book.id])}>
                  <span className="min-w-0 flex-1 wrap-anywhere">{name}</span>
                  {picked ? <Check aria-hidden="true" className="size-4 shrink-0" /> : <Plus aria-hidden="true" className="size-4 shrink-0 text-fg-secondary" />}
                </button>
              </li>;
            })}
          </ul>
        </div>)}
      </div> : <div className="grid gap-1 px-2 pb-1">
        <p className="text-sm text-fg-secondary">
          {query.trim() ? "No books match your search." : activeFilter === "worked" ? "No books have commentary or translation edits yet." : "No books match this filter."}
        </p>
        <div className="flex flex-wrap gap-x-1">
          {query && <button type="button" className={clearButton} onClick={() => { setQuery(""); search.current?.focus(); }}>Clear search</button>}
          {activeFilter !== "all" && <button type="button" className={clearButton} onClick={() => { setFilter("all"); search.current?.focus(); }}>Show all books</button>}
        </div>
      </div>}
    </section>
    <section aria-labelledby={`${uid}-selected`} className={panel}>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-2">
        <h3 id={`${uid}-selected`} className="flex items-center gap-2 text-sm font-semibold">
          <ListChecks aria-hidden="true" className="size-4 shrink-0" /> Selected books
          <span role="status" className="rounded-full bg-md-surface-container px-1.5 text-xs font-normal text-fg-secondary">({chosen.length})</span>
        </h3>
        {chosen.length > 0 && <button type="button" className={clearButton}
          onClick={() => { onChange([]); search.current?.focus(); }}>
          <Trash2 aria-hidden="true" className="size-3.5" /> Clear all
        </button>}
      </div>
      {chosen.length ? <ul ref={remove} className="max-h-[22rem] divide-y divide-border-subtle overflow-y-auto overscroll-contain p-0.5">
        {chosen.map((book, index) => {
          const name = displayExportBook(book, naming);
          return <li key={book.id} className="flex min-w-0 items-center gap-1">
            <span className="min-w-0 flex-1 wrap-anywhere px-2 py-2 text-sm">{name}</span>
            <button type="button" aria-label={`Remove ${name} from selection`} title={`Remove ${name}`} className={iconButton}
              onClick={() => removeSelected(book.id, index)}><X aria-hidden="true" className="size-4" /></button>
          </li>;
        })}
      </ul> : <p className="px-2 py-1 text-sm text-fg-secondary">Choose books from the picker to add them here.</p>}
    </section>
  </div>;
}
