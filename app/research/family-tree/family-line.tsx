"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Fragment, useState } from "react";

export type LineItem = { id: string; name: string; href: string; /** Not named in the chosen texts. */ hidden: boolean; /** Unnamed generations before this person. */ gap: boolean; /** The link to the person before is uncertain. */ unsure: boolean };
const item = "inline-flex min-h-11 items-center rounded-full px-2 text-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring";
const pill = "inline-flex min-h-7 items-center rounded-full border border-dashed border-border-control px-2.5 text-xs text-fg-secondary";

/** The path down to the open person. Long paths fold in the middle; people the filter hides leave a mark, so nobody looks like a direct child who is not. */
export function FamilyLine({ steps, label }: { steps: LineItem[]; label: string }) {
  const [open, setOpen] = useState(false), folded = !open && steps.length > 6;
  const shown = folded ? [...steps.slice(0, 1), null, ...steps.slice(-3)] : steps;
  const rows: ({ step: LineItem } | { hidden: number; key: string } | null)[] = [];
  for (const step of shown) {
    const last = rows.at(-1);
    if (!step) rows.push(null);
    else if (!step.hidden || step === steps.at(-1)) rows.push({ step });
    else if (last && "hidden" in last) last.hidden++;
    else rows.push({ hidden: 1, key: step.id });
  }
  return <nav aria-label={label}><ol className="flex min-w-0 flex-wrap items-center">{rows.map((row, index) => {
    const arrow = index > 0 && <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180" />;
    if (!row) return <li key="fold" className="flex items-center">{arrow}<button type="button" aria-expanded={false} aria-label={`Show ${steps.length - 4} more generations`} onClick={() => setOpen(true)} className="inline-flex min-h-11 items-center px-1 focus-visible:outline-2 focus-visible:outline-focus-ring"><span className="inline-flex min-h-7 items-center rounded-full bg-fg-primary/5 px-2.5 text-xs font-medium tabular-nums">+{steps.length - 4}</span></button></li>;
    if ("hidden" in row) return <li key={row.key} className="flex items-center">{arrow}<span className={pill}>{row.hidden} hidden by filter</span></li>;
    const { step } = row, here = step === steps.at(-1);
    return <Fragment key={step.id}>{step.unsure && <li className="flex items-center">{arrow}<span className={pill}>uncertain</span></li>}{step.gap && <li className="flex items-center">{arrow}<span className={pill}>unnamed generations</span></li>}
      <li className="flex min-w-0 items-center">{arrow}{here ? <span aria-current="true" className="px-2 text-sm font-semibold wrap-anywhere">{step.name}</span> : <Link href={step.href} prefetch={false} scroll={false} className={item}>{step.name}</Link>}</li></Fragment>;
  })}</ol></nav>;
}
