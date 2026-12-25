"use client";

import { ButtonProgress } from "@/app/components/button-progress";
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
        {preserveContent ? <>{children}{pending&&<span className="pointer-events-none absolute end-1 top-1 grid size-6 place-items-center rounded-full bg-md-dialog text-fg-primary shadow-sm"><LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin"/></span>}</> : <ButtonProgress pending={pending}>{children}</ButtonProgress>}
      </button>
      <span role="status" aria-atomic="true" className="sr-only">{pending ? pendingLabel : ""}</span>
    </>
  );
}
