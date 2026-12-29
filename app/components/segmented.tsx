"use client";

import type { LucideIcon } from "lucide-react";
import { useId, type ReactNode } from "react";
import { segmentClass, segmentTrackClass } from "./segment-class";

export type SegmentedOption<T extends string> = { value: T; label: string; icon?: LucideIcon };

/** Pick one of two to four short options, on a single row (#497).
 * One neutral track; only the chosen option has a fill, gray and not blue (#332). Icons show when there is room for them,
 * and the words always stay. Changes apply at once. */
export function Segmented<T extends string>({ label, value, options, onChange, disabled = false, labelAccessory }: {
  label: string; value: T; options: readonly SegmentedOption<T>[]; onChange: (value: T) => void; disabled?: boolean; labelAccessory?: ReactNode;
}) {
  const id = useId();
  return <div role="group" aria-labelledby={id} className="@container min-w-0">
    {labelAccessory?<div className="flex min-w-0 items-center justify-between gap-1"><span id={id} className="text-sm font-medium">{label}</span>{labelAccessory}</div>:<span id={id} className="mb-1 block text-sm font-medium">{label}</span>}
    <div className={segmentTrackClass}><div className="dx-scroll rounded-full grid auto-cols-[minmax(min-content,1fr)] grid-flow-col overflow-x-auto">
      {options.map(({ value: option, label: text, icon: Icon }) => <button key={option} type="button" aria-pressed={option === value} disabled={disabled} onClick={() => { if (option !== value) onChange(option); }} className={`${segmentClass} px-2`}>
        {Icon && <Icon aria-hidden="true" className={`size-4 shrink-0 ${options.length > 2 ? "hidden @min-[22rem]:block" : ""}`} />}<span>{text}</span>
      </button>)}
    </div></div>
  </div>;
}
