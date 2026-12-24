"use client";

import { LoaderCircle } from "lucide-react";
import type { ComponentPropsWithoutRef } from "react";
import { useFormStatus } from "react-dom";

type PendingSubmitButtonProps = Omit<ComponentPropsWithoutRef<"button">, "type"> & {
  pendingLabel: string;
  /** Keep list rows and icon-only actions the same size during submission. */
  preserveContent?:boolean;
};

/** Place inside the form that owns the server action. */
export function PendingSubmitButton({ children, pendingLabel, disabled, className, preserveContent=false, ...button }: PendingSubmitButtonProps) {
  const { pending } = useFormStatus();
  return (
    <>
      <button
        {...button}
        type="submit"
        disabled={disabled || pending}
        aria-busy={pending || undefined}
        aria-label={pending ? pendingLabel : button["aria-label"]}
        className={`${className ?? ""}${preserveContent?" relative":""}${pending ? " cursor-wait opacity-70" : ""}`}
      >
        {preserveContent ? <>{children}{pending&&<span className="pointer-events-none absolute end-1 top-1 grid size-6 place-items-center rounded-full bg-md-dialog text-md-primary shadow-sm"><LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin"/></span>}</> : pending ? (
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
