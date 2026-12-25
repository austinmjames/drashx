"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

/** Freezes the fields inside it from the moment a save starts until it answers, so nothing typed late is lost (#614).
 * Form actions are followed on their own; pass `pending` for any other save. If the lock took focus from a field
 * and the field is still there afterwards, focus goes back to it. Takes no space in the layout. */
export function FormLock({ pending = false, children }: { pending?: boolean; children: ReactNode }) {
  const form = useFormStatus(), locked = pending || form.pending;
  const area = useRef<HTMLFieldSetElement>(null), last = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (locked) return;
    const field = last.current;
    if (field?.isConnected && field !== document.activeElement && (!document.activeElement || document.activeElement === document.body)) field.focus({ preventScroll: true });
  }, [locked]);
  return <fieldset ref={area} role="none" disabled={locked} className="contents"
    // The field is noted when it gets focus, because browsers differ on when they let go of one that was just disabled.
    onFocusCapture={event => { last.current = event.target; }}
    onBlurCapture={() => { if (!area.current?.disabled) last.current = null; }}>{children}</fieldset>;
}

/** Put this in a form to tell fields outside it, joined by `form="…"`, when it is saving. */
export function FormPending({ onChange }: { onChange: (pending: boolean) => void }) {
  const { pending } = useFormStatus();
  useEffect(() => onChange(pending), [pending, onChange]);
  return null;
}
