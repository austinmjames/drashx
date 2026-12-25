import { StatusLine } from "@/app/components/status-line";
import type { ReactNode } from "react";
import { accountControlClass } from "./account-fields";

/** Shared form pieces (#497): one text box, one label layout, one help line, one error line. */
export const inputClass = `${accountControlClass} min-w-0 py-2 font-normal`;
export const fieldClass = "grid min-w-0 content-start gap-1 text-sm font-medium";
/** A label wrapped around its control. Give the control `aria-describedby={helpId}` when using help or error. */
export function Field({ label, help, error, helpId, children }: { label: string; help?: string; error?: string; helpId?: string; children: ReactNode }) {
  return <div className="grid min-w-0 content-start gap-1">
    <label className={fieldClass}>{label}{children}</label>
    {(error || help) && (error ? <StatusLine error id={helpId}>{error}</StatusLine> : <p id={helpId} className="text-[13px] leading-5 text-fg-secondary">{help}</p>)}
  </div>;
}
