"use client";

import { ArrowLeft, BookOpen, Check, ChevronRight, Layers, Plus } from "lucide-react";
import { useState } from "react";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import type { BookChoiceNode } from "@/app/projects/new/project-book-taxonomy";

const item = "flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-2 py-1 text-sm focus-visible:outline-2 focus-visible:outline-focus-ring";
function Name({ node }: { node: BookChoiceNode }) {
  return <span className="min-w-0 flex-1 wrap-anywhere">{node.hebrew ? <>
    <span lang="he" dir="rtl" className="font-semibold">{node.hebrew}</span>{" "}
    <span className="text-xs text-fg-secondary-elevated">{node.title}</span>
  </> : node.title}</span>;
}

export function ExportBookSelection({ roots, ids, onChange }: { roots: BookChoiceNode[]; ids: number[]; onChange: (ids: number[]) => void }) {
  const [path, setPath] = useState<BookChoiceNode[]>([]);
  const inside = path.at(-1);
  const selected = new Set(ids);
  return <fieldset className="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-3">
    <legend className="px-1 text-sm font-semibold">Books to export</legend>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p role="status" className="text-sm text-fg-secondary-elevated">{ids.length ? `${ids.length} selected` : "Choose at least one book."}</p>
      {ids.length > 0 && <button type="button" onClick={() => onChange([])} className={accountSecondaryButtonClass}>Clear selection</button>}
    </div>
    {inside && <div className="flex min-w-0 items-center gap-2">
      <button type="button" aria-label="Back one category" title="Back one category" onClick={() => setPath(path.slice(0, -1))}
        className={`${accountSecondaryButtonClass} min-w-11 px-0`}><ArrowLeft aria-hidden="true" className="size-4" /></button>
      <Name node={inside} />
    </div>}
    <ul className="divide-y divide-border-strong rounded-xl border border-border-strong bg-surface p-1">
      {(inside?.children ?? roots).map(node => {
        const all = node.ids.every(id => selected.has(id));
        const label = `${all ? "Remove" : "Add"} ${node.title}${node.children.length ? " books" : ""}`;
        return <li key={node.key} className="flex min-w-0 items-center gap-2 p-1">
          {node.children.length ? <button type="button" className={`${item} flex-1 text-start hover:bg-md-surface-high`} onClick={() => setPath([...path,node])}>
            <Layers aria-hidden="true" className="size-4 shrink-0" /><Name node={node} />
            <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
          </button> : <span className={`${item} flex-1`}><BookOpen aria-hidden="true" className="size-4 shrink-0" /><Name node={node} /></span>}
          <button type="button" aria-pressed={all} aria-label={label} title={label} className={`${accountSecondaryButtonClass} min-w-11 px-0`}
            onClick={() => onChange(all ? ids.filter(id => !node.ids.includes(id)) : [...new Set([...ids, ...node.ids])])}>
            {all ? <Check aria-hidden="true" className="size-4" /> : <Plus aria-hidden="true" className="size-4" />}
          </button>
        </li>;
      })}
    </ul>
  </fieldset>;
}
