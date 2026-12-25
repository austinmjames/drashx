"use client";

import type { LucideIcon } from "lucide-react";
import { useId } from "react";

export type SegmentedOption<T extends string> = { value: T; label: string; icon?: LucideIcon };

/** Pick one of two to four short options, on a single row (#497).
 * One neutral track; only the chosen option has a fill, gray and not blue (#332). Icons show when there is room for them,
 * and the words always stay. Changes apply at once. */
export function Segmented<T extends string>({ label, value, options, onChange, disabled = false }: {
  label: string; value: T; options: readonly SegmentedOption<T>[]; onChange: (value: T) => void; disabled?: boolean;
}) {
  const id = useId();
  return <div role="group" aria-labelledby={id} className="@container min-w-0">
    <span id={id} className="mb-1 block text-sm font-medium">{label}</span>
    <div className="grid auto-cols-[minmax(min-content,1fr)] grid-flow-col overflow-x-auto rounded-xl bg-md-surface-container">
      {options.map(({ value: option, label: text, icon: Icon }) => {
        const chosen = option === value;
        return <button key={option} type="button" aria-pressed={chosen} disabled={disabled} onClick={() => { if (!chosen) onChange(option); }}
          className="group grid min-h-11 min-w-0 rounded-xl p-0.5 text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring disabled:opacity-50">
          <span className={`flex min-w-0 items-center justify-center gap-1.5 rounded-[0.625rem] px-1 text-center leading-tight ${chosen ? "bg-md-secondary-container font-semibold text-md-on-secondary-container forced-colors:border-2" : "text-fg-secondary group-hover:text-fg-primary"}`}>
            {Icon && <Icon aria-hidden="true" className={`size-4 shrink-0 ${options.length > 2 ? "hidden @min-[22rem]:block" : ""}`} />}
            <span>{text}</span>
          </span>
        </button>;
      })}
    </div>
  </div>;
}
