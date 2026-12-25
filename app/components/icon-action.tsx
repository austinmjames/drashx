"use client";

import { LoaderCircle, type LucideIcon } from "lucide-react";
import type { ComponentPropsWithRef } from "react";
import { useFormStatus } from "react-dom";
import { actionButtonClass, type ActionVariant } from "./action-button";
import { semanticIcons } from "./semantic-icons";

const icons: Record<"save" | "send" | "search", LucideIcon> = { save: semanticIcons.save, send: semanticIcons.send, search: semanticIcons.search };

type IconActionProps = Omit<ComponentPropsWithRef<"button">, "children" | "className" | "aria-label" | "aria-busy" | "title"> & {
  action: keyof typeof icons;
  /** Say what it acts on: "Save map". Screen readers and the hover hint use it. */
  label: string;
  /** Set this when the work is not a form action; form actions are followed on their own. */
  pending?: boolean;
  pendingLabel?: string;
  /** For a search that may be refined while it runs. */
  keepEnabled?: boolean;
  variant?: ActionVariant;
  /** Nothing to do yet, such as an unchanged choice. Looks and acts disabled but keeps keyboard focus. */
  idle?: boolean;
};

/** The main action of a form or panel as a round icon button: a check saves, an arrow sends (#332).
 * Only for these familiar actions. Publish, delete, access, payment and sign-in keep their words. */
export function IconAction({ action, label, pending = false, pendingLabel = "Saving…", keepEnabled = false, variant = "primary", idle = false, type = "submit", onClick, ...button }: IconActionProps) {
  const form = useFormStatus();
  const busy = pending || (type === "submit" && form.pending);
  const Icon = busy ? LoaderCircle : icons[action];
  const held = busy && !keepEnabled;
  // While it works the button ignores presses but is not `disabled`, which would drop keyboard focus.
  return <>
    <button {...button} type={type} onClick={event => { if (held || idle) event.preventDefault(); else onClick?.(event); }} aria-disabled={held || idle || undefined} aria-busy={busy || undefined} aria-label={held ? pendingLabel : label} title={label} data-icon-action={action} className={`${actionButtonClass(variant, true)} ${held ? "cursor-wait opacity-70" : idle ? "cursor-default opacity-50" : ""}`}>
      <Icon aria-hidden="true" className={`size-5 shrink-0 ${busy ? "motion-safe:animate-spin" : action === "send" ? "rtl:rotate-180" : ""}`} />
    </button>
    <span role="status" className="sr-only">{busy ? pendingLabel : ""}</span>
  </>;
}
