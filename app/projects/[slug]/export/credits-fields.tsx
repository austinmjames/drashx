"use client";

import { Plus, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import {
  EXPORT_CREDIT_CUSTOM_ROLE_LIMIT,
  EXPORT_CREDIT_LIMIT,
  EXPORT_CREDIT_NAME_LIMIT,
  EXPORT_CREDIT_ROLES,
  type ExportCredit,
  type ExportCreditRole,
} from "@/lib/export-credits";

const input = `${accountControlClass} min-w-0`;
const roles = Object.entries(EXPORT_CREDIT_ROLES) as [ExportCreditRole, string][];

export function ExportCreditsFields({ credits, onChange }: {
  credits: readonly ExportCredit[];
  onChange: (credits: ExportCredit[]) => void;
}) {
  const nameInputs = useRef<(HTMLInputElement | null)[]>([]);
  const add = useRef<HTMLButtonElement>(null);
  const focus = useRef<number | "add" | null>(null);

  useEffect(() => {
    if (focus.current === "add") add.current?.focus();
    else if (typeof focus.current === "number") nameInputs.current[focus.current]?.focus();
    focus.current = null;
  }, [credits]);

  function update(index: number, credit: ExportCredit) {
    onChange(credits.map((row, i) => i === index ? credit : row));
  }

  return (
    <div className="grid min-w-0 gap-3">
      <p className="text-sm text-fg-secondary">Enter names and roles as you want them to appear in the PDF.</p>
      {credits.length > 0 && <ol aria-label="Credits in print order" className="grid min-w-0 divide-y divide-border-subtle">
        {credits.map((credit, index) => (
          <li key={index} className="py-2">
            <fieldset className="grid min-w-0 grid-cols-[minmax(0,1fr)_2.75rem] gap-2 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_2.75rem]">
              <legend className="sr-only">Credit {index + 1}</legend>
              <label className="col-span-2 grid min-w-0 gap-1 text-xs font-medium sm:col-span-1">Name
                <input ref={node => { nameInputs.current[index] = node; }}
                  value={credit.name} className={input} maxLength={EXPORT_CREDIT_NAME_LIMIT}
                  onChange={e => update(index, { ...credit, name: e.target.value })} />
              </label>
              <label className="grid min-w-0 gap-1 text-xs font-medium">Role
                <select value={credit.role} className={input}
                  onChange={e => {
                    const role = e.target.value as ExportCreditRole;
                    update(index, { name: credit.name, role, ...(role === "other" && { customRole: "" }) });
                  }}>
                  {roles.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <button type="button" aria-label={`Remove credit ${index + 1}`} title="Remove credit"
                className="inline-flex size-11 items-center justify-center self-end rounded-full text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"
                onClick={() => {
                  focus.current = credits.length > 1 ? Math.min(index, credits.length - 2) : "add";
                  onChange(credits.filter((_, i) => i !== index));
                }}><X aria-hidden="true" className="size-4" /></button>
              {credit.role === "other" && (
                <label className="col-span-2 grid min-w-0 gap-1 text-xs font-medium">Custom role
                  <input value={credit.customRole ?? ""} className={input} maxLength={EXPORT_CREDIT_CUSTOM_ROLE_LIMIT}
                    onChange={e => update(index, { ...credit, customRole: e.target.value })} />
                </label>
              )}
            </fieldset>
          </li>
        ))}
      </ol>}
      <button ref={add} type="button" className={`${accountSecondaryButtonClass} w-fit disabled:opacity-50`}
        disabled={credits.length >= EXPORT_CREDIT_LIMIT} onClick={() => {
          focus.current = credits.length;
          onChange([...credits, { name: "", role: "author" }]);
        }}><Plus aria-hidden="true" className="size-4" /> Add Credit</button>
      {credits.length >= EXPORT_CREDIT_LIMIT && <p className="text-sm text-fg-secondary">You can add up to {EXPORT_CREDIT_LIMIT} credits.</p>}
    </div>
  );
}
