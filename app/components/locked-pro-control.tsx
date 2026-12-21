"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { useId, useRef } from "react";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";

/** Planned Pro control. Free users get a plan prompt; complimentary Pro sees that the tool is not ready. */
export function LockedProControl({ label, complimentaryPro = false, layout = "row" }: {
  label: string;
  complimentaryPro?: boolean;
  layout?: "row" | "button";
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const row = layout === "row";
  return <>
    <button ref={trigger} type="button" aria-haspopup="dialog" aria-label={`${label}, locked`}
      onClick={() => dialog.current?.showModal()}
      className={row
        ? "flex min-h-12 w-full items-center gap-3 px-4 py-2 text-start text-sm text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"
        : "inline-flex min-h-11 items-center gap-2 rounded-full border border-border-control px-3 text-sm text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"}>
      <Lock aria-hidden="true" className="size-3.5 shrink-0" />
      <span className={row ? "flex-1" : undefined}>{label}</span>
      <span className="text-xs">Locked</span>
    </button>
    <dialog ref={dialog} aria-labelledby={titleId} onClose={() => trigger.current?.focus({ preventScroll: true })}
      className="m-auto w-[min(24rem,calc(100%-2rem))] rounded-2xl bg-md-dialog p-4 text-fg-primary shadow-xl backdrop:bg-scrim/45">
      <h2 id={titleId} className="text-lg font-semibold">{label}</h2>
      <p className="mt-2 text-sm leading-relaxed text-fg-secondary">
        {complimentaryPro
          ? "This Pro feature is planned and not available yet."
          : "Pro isn’t available yet. You don’t need to upgrade to use the tools you already have."}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {!complimentaryPro && <Link href="/pricing" className={accountSecondaryButtonClass}>Compare planned tiers</Link>}
        <button type="button" className={accountSecondaryButtonClass} onClick={() => dialog.current?.close()}>Close</button>
      </div>
    </dialog>
  </>;
}
