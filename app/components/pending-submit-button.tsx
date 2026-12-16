"use client";

import { LoaderCircle } from "lucide-react";
import type { ComponentPropsWithoutRef } from "react";
import { useFormStatus } from "react-dom";

type PendingSubmitButtonProps = Omit<ComponentPropsWithoutRef<"button">, "type"> & {
  pendingLabel: string;
};

/** Place inside the form that owns the server action. */
export function PendingSubmitButton({ children, pendingLabel, disabled, className, ...button }: PendingSubmitButtonProps) {
  const { pending } = useFormStatus();
  return (
    <>
      <button
        {...button}
        type="submit"
        disabled={disabled || pending}
        aria-busy={pending || undefined}
        aria-label={pending ? pendingLabel : button["aria-label"]}
        className={`${className ?? ""}${pending ? " cursor-wait opacity-70" : ""}`}
      >
        {pending ? (
          <span className="inline-flex items-center gap-2">
            <LoaderCircle aria-hidden="true" className="size-4 shrink-0 motion-safe:animate-spin" />
            {pendingLabel}
          </span>
        ) : children}
      </button>
      <span role="status" aria-atomic="true" className="sr-only">{pending ? pendingLabel : ""}</span>
    </>
  );
}
