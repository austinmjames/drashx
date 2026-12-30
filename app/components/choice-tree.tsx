"use client";
import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { actionButtonClass } from "./action-button";

const row = "flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-xl px-2 text-sm hover:bg-fg-primary/5 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-focus-ring";
const box = "size-4 shrink-0 accent-md-primary outline-none";

/** Pick any number from groups that open (#332). A group's own box takes all of it, and shows a dash when only some is
 * picked. Nothing picked means everything. A group with one choice is shown as that choice. */
export function ChoiceTree<T extends string>({ label, groups, value, onChange }: {
  label: string;
  groups: readonly { id: string; label: string; options: readonly { value: T; label: string }[] }[];
  value: readonly T[];
  onChange: (value: T[]) => void;
}) {
  const id = useId(), [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(groups.filter(group => group.options.some(option => value.includes(option.value)) && !group.options.every(option => value.includes(option.value))).map(group => group.id)));
  const order = groups.flatMap(group => group.options.map(option => option.value));
  const set = (changed: readonly T[], on: boolean) => onChange(order.filter(option => changed.includes(option) ? on : value.includes(option)));
  const choice = (option: { value: T; label: string }) => <label className={row}><input type="checkbox" className={box} checked={value.includes(option.value)} onChange={e => set([option.value], e.target.checked)} />{option.label}</label>;
  return <div role="group" aria-label={label} className="grid min-w-0 gap-1">
    <span aria-hidden="true" className="text-sm font-medium">{label}</span>
    <ul className="-mx-2 min-w-0">{groups.map(group => {
      if (group.options.length === 1) return <li key={group.id} className="flex">{choice(group.options[0])}</li>;
      const picked = group.options.filter(option => value.includes(option.value)).length, all = picked === group.options.length, shown = open.has(group.id);
      return <li key={group.id}>
        <div className="flex min-w-0 items-center">
          <label className={row}><input type="checkbox" className={box} checked={all} ref={input => { if (input) input.indeterminate = picked > 0 && !all; }} onChange={() => set(group.options.map(option => option.value), !all)} />{group.label}</label>
          <button type="button" aria-expanded={shown} aria-controls={`${id}-${group.id}`} aria-label={`${group.label}: ${shown ? "hide" : "show"} regions`} className={actionButtonClass("quiet", true)}
            onClick={() => setOpen(old => { const next = new Set(old); if (!next.delete(group.id)) next.add(group.id); return next; })}><ChevronDown aria-hidden="true" strokeWidth={1.5} className={`size-5 transition-transform motion-reduce:transition-none ${shown ? "rotate-180" : ""}`} /></button>
        </div>
        <ul id={`${id}-${group.id}`} hidden={!shown} className="ps-7">{group.options.map(option => <li key={option.value} className="flex">{choice(option)}</li>)}</ul>
      </li>;
    })}</ul>
  </div>;
}
