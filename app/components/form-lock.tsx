"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

/** Freezes the fields inside it from the moment a save starts until it answers, so nothing typed late is lost (#614).
 * Form actions are followed on their own; pass `pending` for any other save. If the lock took focus from a field
 * and the field is still there afterwards, focus goes back to it. Takes no space in the layout. */
export function FormLock({ pending = false, children }: { pending?: boolean; children: ReactNode }) {
  const form = useFormStatus(), locked = pending || form.pending;
  const area = useRef<HTMLFieldSetElement>(null), last = useRef<HTMLElement | null>(null);
  // A layout effect runs before the browser lets go of the field that was just disabled.
  useLayoutEffect(() => {
    if (locked) {
      const field = document.activeElement;
      last.current = field instanceof HTMLElement && area.current?.contains(field) ? field : null;
      return;
    }
    const field = last.current;
    last.current = null;
    if (field?.isConnected && (!document.activeElement || document.activeElement === document.body)) field.focus({ preventScroll: true });
  }, [locked]);
  return <fieldset ref={area} role="none" disabled={locked} className="contents">{children}</fieldset>;
}

/** Put this in a form to tell fields outside it, joined by `form="…"`, when it is saving. */
export function FormPending({ onChange }: { onChange: (pending: boolean) => void }) {
  const { pending } = useFormStatus();
  useEffect(() => onChange(pending), [pending, onChange]);
  return null;
}
