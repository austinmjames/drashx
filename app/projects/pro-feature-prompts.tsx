import Link from "next/link";
import { ArrowRight, ChevronDown, LockKeyhole } from "lucide-react";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { proPlanFeatures } from "@/lib/plan-preview";

export function ProFeaturePrompts() {
  return (
    <details className="group rounded-2xl bg-md-surface-container">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">
        <LockKeyhole aria-hidden="true" className="size-4 shrink-0" />
        <span className="min-w-0 flex-1">Planned Pro features</span>
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 motion-safe:transition-transform group-open:rotate-180" />
      </summary>
      <div className="flex min-w-0 flex-col gap-4 px-4 pb-4">
        <p className="text-sm leading-relaxed text-fg-secondary-elevated">
          Pro isn’t available yet. You don’t need to upgrade to use the tools you already have.
        </p>
        <dl className="grid gap-3 text-sm">
          {proPlanFeatures.map(({ name, status }) => (
            <div key={name} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
              <dt className="wrap-break-word">{name}</dt>
              <dd className="text-right text-fg-secondary-elevated">
                {status === "preview" ? "Available now" : "Planned"}
              </dd>
            </div>
          ))}
        </dl>
        <Link href="/pricing" className={`${accountSecondaryButtonClass} self-start`}>
          Compare planned tiers <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
        </Link>
      </div>
    </details>
  );
}
