import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";

const description =
  "Compare the planned DrashX Free and Pro tiers for scripture study, collaborative commentary, and print-ready books.";

export const metadata: Metadata = {
  title: "Pricing · DrashX",
  description,
};

const plans = [
  {
    id: "free",
    name: "Free",
    summary: "For studying scripture and writing with one collaborator.",
    features: [
      "Read and search every loaded text",
      "Word study and a personal library",
      "One project with one collaborator",
      "Commentary and comments",
      "PDF export with a watermark or a page limit",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    summary: "Per project, with monthly or yearly billing planned.",
    features: [
      "Everything in Free",
      "Unlimited collaborators",
      "Full KDP hardcover export with a print-ready interior and cover template",
      "Clean PDF export",
      "Project translation editing",
      "Introductions and version history",
      "Priority support",
    ],
  },
] as const;

export default function PricingPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-10 md:px-6 md:py-16">
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight md:text-5xl">Pricing</h1>
        <p className="max-w-prose text-base leading-relaxed text-fg-secondary">
          Compare the planned Free and Pro tiers for reading, collaborative commentary, and making books.
        </p>
        <p className="font-semibold">Pricing coming soon</p>
      </header>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
        {plans.map((plan) => (
          <section
            key={plan.id}
            aria-labelledby={plan.id + "-plan"}
            className="flex min-w-0 flex-col gap-5 rounded-xl border border-border-strong p-5 md:p-6"
          >
            <header className="flex flex-col gap-2">
              <h2 id={plan.id + "-plan"} className="text-2xl font-semibold">{plan.name}</h2>
              <p className="leading-relaxed text-fg-secondary">{plan.summary}</p>
            </header>
            <ul className="grid gap-3 border-t border-border-subtle pt-5" role="list">
              {plan.features.map((feature) => (
                <li key={feature} className="flex min-w-0 items-start gap-3">
                  <Check aria-hidden="true" className="mt-1 size-4 shrink-0" strokeWidth={1.5} />
                  <span className="min-w-0 wrap-break-word leading-relaxed">{feature}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <Link
        href="/browse"
        className="inline-flex min-h-11 items-center self-start rounded-md border border-border-control px-4 text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        Browse the texts
      </Link>
    </main>
  );
}
