import { Check, Minus } from "lucide-react";
import type { ReactNode } from "react";

/** The drawn part of a switch (#497). For a button with role="switch"; `busy` replaces the mark while saving. */
export function SwitchTrack({ checked, busy }: { checked: boolean; busy?: ReactNode }) {
  return <span data-switch-track aria-hidden="true" className={`relative h-6 w-10 shrink-0 rounded-full border-2 ${checked ? "border-fg-primary bg-inverted" : "border-border-control bg-surface"}`}>
    <span data-switch-thumb className={`absolute top-0.5 grid size-4 place-items-center rounded-full ${checked ? "end-0.5 bg-fg-inverted text-fg-primary" : "start-0.5 bg-fg-secondary text-surface"}`}>
      {busy || (checked ? <Check className="size-3" /> : <Minus className="size-3" />)}
    </span>
  </span>;
}

// The marks follow `peer-checked`, not `group-has-checked`: browsers cannot narrow that form, and one switch style
// then restyles every element on the page whenever anything gains focus or opens.
type SwitchProps = { label: string; grouped?: boolean; disabled?: boolean; inline?: boolean } & (
  /** Inside a form: the browser keeps the value. */
  | { name: string; defaultChecked: boolean; /** The form's id, when the switch sits outside it. */ form?: string; checked?: never; onChange?: never }
  | { checked: boolean; onChange: (checked: boolean) => void; name?: string; form?: never; defaultChecked?: never }
);
/** A labeled on/off choice. The whole row is the target. Use `grouped` in a list of switches. */
export function Switch({ label, grouped = false, disabled = false, inline = false, name, form, defaultChecked, checked, onChange }: SwitchProps) {
  return <label className={`flex min-h-11 min-w-0 items-center gap-3 text-sm ${inline ? "w-fit max-w-full justify-start" : "justify-between"} ${grouped ? "rounded-xl px-2 py-1 hover:bg-md-surface-high" : "font-medium"}`}>
    <span className="min-w-0 wrap-anywhere">{label}</span>
    <span className="relative inline-flex h-6 w-10 shrink-0 items-center">
      <input type="checkbox" role="switch" name={name} form={form} disabled={disabled} defaultChecked={defaultChecked} checked={checked} onChange={onChange && (event => onChange(event.target.checked))}
        className="peer absolute inset-0 z-10 m-0 size-full cursor-pointer opacity-0 disabled:cursor-default" />
      <span data-switch-track aria-hidden="true" className="absolute inset-0 rounded-full border-2 border-border-control bg-surface peer-checked:border-fg-primary peer-checked:bg-inverted peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus-ring peer-disabled:opacity-50" />
      <span data-switch-thumb aria-hidden="true" className="pointer-events-none absolute start-1 grid size-4 place-items-center rounded-full bg-fg-secondary text-surface transition-transform peer-checked:translate-x-4 peer-checked:bg-fg-inverted peer-checked:text-fg-primary rtl:peer-checked:-translate-x-4 peer-checked:[&>:first-child]:block peer-checked:[&>:last-child]:hidden motion-reduce:transition-none">
        <Check className="hidden size-3" /><Minus className="size-3" />
      </span>
    </span>
  </label>;
}
