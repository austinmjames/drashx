"use client";

import { ArrowLeft, BookOpen, Check, ChevronRight, Layers, Plus, X } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import type { BookChoiceNode } from "@/app/projects/new/project-book-taxonomy";
import {
  displayExportBook, exportBookMatches, EXPORT_BOOK_FILTERS, namedExportTaxonomy,
  type ExportBookCoverage, type ExportBookFilter,
} from "@/lib/export-book-picker";
import type { ReaderNaming } from "@/lib/reader-names";

const item = "flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-2 py-1 text-sm focus-visible:outline-2 focus-visible:outline-focus-ring";
const icon = "inline-flex size-11 shrink-0 items-center justify-center rounded-full text-md-on-secondary-container hover:bg-md-secondary-container focus-visible:outline-2 focus-visible:outline-focus-ring";
const compactButton = `${accountSecondaryButtonClass} min-h-11 px-3`;

export function ExportBookSelection({ roots, books, coverage, naming, ids, onChange }: {
  roots: BookChoiceNode[]; books: {id:number;slug:string;title:string}[];
  coverage: ExportBookCoverage | null; naming: ReaderNaming;
  ids: number[]; onChange: (ids: number[]) => void;
}) {
  const uid = useId();
  const [filter, setFilter] = useState<ExportBookFilter>("worked");
  const [path, setPath] = useState<string[]>([]);
  const visible = useMemo(()=>namedExportTaxonomy(roots,books,naming,id=>exportBookMatches(id,filter,coverage)),[roots,books,naming,filter,coverage]);
  let level = visible;
  let inside: BookChoiceNode | undefined;
  for (const key of path) {
    const next = level.find(node=>node.key===key);
    if (!next) break;
    inside = next;
    level = next.children;
  }
  const selected = new Set(ids);
  const chosen = books.filter(book=>selected.has(book.id));
  return <div className="grid min-w-0 gap-3 md:grid-cols-2">
    <section aria-labelledby={`${uid}-available`} className="min-w-0 rounded-xl border border-border-subtle bg-surface p-2.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 id={`${uid}-available`} className="text-sm font-semibold">Book picker</h3>
        <label className="flex min-w-0 flex-wrap items-center gap-1.5 text-sm">
          <span className="sr-only">Filter available books</span>
          <select className="min-h-11 max-w-full rounded-lg border border-border-control bg-canvas px-2 text-sm text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring"
            value={coverage ? filter : "all"} onChange={event=>{setFilter(event.target.value as ExportBookFilter);setPath([]);}}>
            {EXPORT_BOOK_FILTERS.filter(option=>coverage || option.value==="all").map(option=><option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
      </div>
      {!coverage && <p className="px-2 pb-2 text-xs text-fg-secondary">Project coverage couldn’t be loaded. Showing all books.</p>}
      {inside && <div className="flex min-w-0 items-center gap-2 px-1 pb-1">
        <button type="button" aria-label="Back one category" title="Back one category" onClick={()=>setPath(path.slice(0,-1))} className={icon}>
          <ArrowLeft aria-hidden="true" className="size-4" />
        </button>
        <span className="min-w-0 wrap-anywhere text-sm font-semibold">{inside.title}</span>
      </div>}
      {level.length ? <ul className="max-h-[22rem] overflow-y-auto overscroll-contain divide-y divide-border-subtle">
        {level.map(node=>{
          const all=node.ids.every(id=>selected.has(id));
          const group=node.children.length>0;
          const label=`${all?"Remove":"Add"} ${node.title}${group?" books":""}`;
          return <li key={node.key} className="flex min-w-0 items-center gap-1">
            {group ? <button type="button" className={`${item} flex-1 text-start hover:bg-md-surface-high`} onClick={()=>setPath([...path,node.key])}>
              <Layers aria-hidden="true" className="size-4 shrink-0" /><span className="min-w-0 flex-1 wrap-anywhere">{node.title}</span>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
            </button> : <span className={`${item} flex-1 wrap-anywhere`}><BookOpen aria-hidden="true" className="size-4 shrink-0" /><span>{node.title}</span></span>}
            <button type="button" aria-label={label} title={label} aria-pressed={all} className={icon}
              onClick={()=>onChange(all?ids.filter(id=>!node.ids.includes(id)):[...new Set([...ids,...node.ids])])}>
              {all?<Check aria-hidden="true" className="size-4"/>:<Plus aria-hidden="true" className="size-4"/>}
            </button>
          </li>;
        })}
      </ul> : <div className="grid gap-2 p-2">
        <p className="text-sm text-fg-secondary">No books match this filter.</p>
        {filter!=="all" && <button type="button" className={`${compactButton} w-fit`} onClick={()=>{setFilter("all");setPath([]);}}>Show all books</button>}
      </div>}
    </section>
    <section aria-labelledby={`${uid}-selected`} className="min-w-0 rounded-xl border border-border-subtle bg-surface p-2.5">
      <div className="mb-2 flex min-h-11 flex-wrap items-center justify-between gap-2">
        <h3 id={`${uid}-selected`} className="text-sm font-semibold">Selected books <span role="status" className="ms-1 text-fg-secondary">({chosen.length})</span></h3>
        {chosen.length>0 && <button type="button" className={compactButton} onClick={()=>onChange([])}>Clear all</button>}
      </div>
      {chosen.length ? <ul className="max-h-[22rem] divide-y divide-border-subtle overflow-y-auto overscroll-contain">
        {chosen.map(book=>{
          const name=displayExportBook(book,naming);
          return <li key={book.id} className="flex min-w-0 items-center gap-2">
            <span className="min-w-0 flex-1 wrap-anywhere px-2 py-2 text-sm">{name}</span>
            <button type="button" aria-label={`Remove ${name} from selection`} title={`Remove ${name}`} className={icon}
              onClick={()=>onChange(ids.filter(id=>id!==book.id))}><X aria-hidden="true" className="size-4"/></button>
          </li>;
        })}
      </ul> : <p className="px-2 py-2 text-sm text-fg-secondary">Choose books from the picker to add them here.</p>}
    </section>
  </div>;
}
