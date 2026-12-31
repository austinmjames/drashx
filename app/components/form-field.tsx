import { StatusLine } from "@/app/components/status-line";
import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from "react";
import { accountControlClass } from "./account-fields";

/** Shared form pieces (#497): one text box, one label layout, one help line, one error line. */
export const inputClass = `${accountControlClass} min-w-0 py-2 font-normal`;
export const fieldClass = "grid min-w-0 content-start gap-1 text-sm font-medium";
/** A label wrapped around its control. A single control is tied to its help or error line, and marked invalid on an error. */
export function Field({ label, help, error, helpId, children }: { label: string; help?: string; error?: string; helpId?: string; children: ReactNode }) {
  const own = useId(), id = helpId ?? own;
  const element = isValidElement(children) ? children as ReactElement<Record<string, unknown>> : null;
  const existing = typeof element?.props["aria-describedby"] === "string" ? element.props["aria-describedby"].trim().split(/\s+/u).filter(Boolean) : [];
  const describedBy = [...new Set([...existing, id])].join(" ");
  const control = (error || help) && element
    ? cloneElement(element, { "aria-describedby": describedBy, ...(error ? { "aria-invalid": true } : {}) }) : children;
  return <div className="grid min-w-0 content-start gap-1">
    <label className={fieldClass}>{label}{control}</label>
    {(error || help) && (error ? <StatusLine error id={id}>{error}</StatusLine> : <p id={id} className="text-[13px] leading-5 text-fg-secondary">{help}</p>)}
  </div>;
}
