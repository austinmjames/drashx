"use client";
import { Check } from "lucide-react";
import { segmentClass } from "./segment-class";

/** Pick any number of choices, or all of them (#332). Nothing picked means everything, so "All" is the
 * same as clearing. Picking every choice is not turned into "All": the list may still leave things out. */
export function ChoiceChips<T extends string>({ label, all, value, options, onChange }: {
  label: string;
  /** Names the choice that clears the rest: "All religions". */
  all: string;
  value: readonly T[];
  options: readonly { value: T; label: string }[];
  onChange: (value: T[]) => void;
}) {
  const chip = `${segmentClass} before:bg-fg-primary/5`;
  const toggle = (option: T) => onChange(options.map(row => row.value).filter(row => row === option ? !value.includes(row) : value.includes(row)));
  return <div role="group" aria-label={label} className="grid min-w-0 gap-1">
    <span aria-hidden="true" className="text-sm font-medium">{label}</span>
    <div className="-ms-0.5 flex min-w-0 flex-wrap">
      <button type="button" aria-pressed={!value.length} onClick={() => onChange([])} className={chip}>{all}</button>
      {options.map(option => {
        const on = value.includes(option.value);
        return <button key={option.value} type="button" aria-pressed={on} onClick={() => toggle(option.value)} className={chip}>
          {on && <Check aria-hidden="true" strokeWidth={1.5} className="size-4 shrink-0" />}{option.label}</button>;
      })}
    </div>
  </div>;
}
