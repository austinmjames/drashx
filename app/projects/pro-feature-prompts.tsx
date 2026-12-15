import Link from "next/link";
import { ChevronDown, LockKeyhole } from "lucide-react";

const features = [
  { name: "Unlimited collaborators", description: "Work with more collaborators on this project." },
  { name: "Full KDP hardcover export", description: "Export a print-ready book interior and a cover template." },
  { name: "Clean PDF export", description: "Export a PDF without a watermark or a page limit." },
  { name: "Project translation editing", description: "Edit the English translation in this project without changing the source text." },
  { name: "Introductions", description: "Author original introductions alongside your commentary." },
  { name: "Version history", description: "Review earlier versions of your project’s work." },
  { name: "Priority support", description: "Get priority help with your project." },
] as const;

/** These are informational controls, not entitlement checks or billing actions. */
export function ProFeaturePrompts() {
  return (
    <section aria-labelledby="project-pro-heading" className="flex min-w-0 flex-col gap-3">
      <h2 id="project-pro-heading" className="text-sm font-medium">Pro features</h2>
      <p className="text-sm leading-relaxed text-fg-secondary">
        These features are locked. Open one to see what Pro will include when it’s available.
      </p>
      <ul className="grid min-w-0 items-start gap-2 md:grid-cols-2" role="list">
        {features.map(({ name, description }) => (
          <li key={name} className="min-w-0">
            <details className="group rounded-xl border border-border-control bg-surface">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">
                <LockKeyhole aria-hidden className="size-4 shrink-0" strokeWidth={1.5} />
                <span className="min-w-0 flex-1 wrap-break-word font-medium">{name}</span>
                <span className="shrink-0 text-xs text-fg-secondary">Locked</span>
                <ChevronDown aria-hidden className="size-4 shrink-0 group-open:rotate-180" strokeWidth={1.5} />
              </summary>
              <div className="flex min-w-0 flex-col gap-2 border-t border-border-subtle px-3 pt-3 pb-2">
                <p className="text-sm leading-relaxed">{description} This feature will require Pro.</p>
                <p className="text-sm text-fg-secondary">Pricing coming soon.</p>
                <Link
                  href="/pricing"
                  aria-label={`Compare Free and Pro plans for ${name}`}
                  className="inline-flex min-h-11 items-center self-start rounded text-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                >
                  Compare plans
                </Link>
              </div>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}
