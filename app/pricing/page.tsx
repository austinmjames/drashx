import { proPlanFeatures } from "@/lib/plan-preview";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Check, Gem, LibraryBig, Tag } from "lucide-react";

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
      "Read, search, and study every available text",
      "One project with one collaborator",
      "Commentary and comments",
      "PDF export with a watermark or a page limit",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    summary: "Per project, with monthly or yearly billing planned.",
    features: ["Everything in Free", ...proPlanFeatures.map(({ name }) => name)],
  },
] as const;

export default function PricingPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-10 sm:px-6 md:py-16">
      <header className="grid justify-items-center gap-4 text-center">
        <span className="inline-flex size-14 items-center justify-center rounded-[1.15rem] bg-md-primary-container text-md-on-primary-container"><Tag aria-hidden="true" className="size-7" strokeWidth={1.5} /></span>
        <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-6xl">Pricing</h1>
        <p className="max-w-prose text-pretty text-base leading-relaxed text-fg-secondary">
          These tiers are planned, not in effect. Collaboration is currently uncapped. Introductions, translation editing, and current PDF exports remain available to members with the appropriate project access.
        </p>
        <p className="rounded-full bg-md-secondary-container px-4 py-2 text-sm font-medium text-md-on-secondary-container">Pricing coming soon</p>
      </header>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
        {plans.map((plan) => (
          <section
            key={plan.id}
            aria-labelledby={plan.id + "-plan"}
            className={`flex min-w-0 flex-col gap-5 rounded-3xl p-5 md:p-6 ${plan.id === "free" ? "bg-md-surface-container" : "bg-md-primary-container text-md-on-primary-container"}`}
          >
            <header className="flex flex-col gap-2">
              {plan.id === "free" ? <BookOpen aria-hidden="true" className="size-6" strokeWidth={1.5} /> : <Gem aria-hidden="true" className="size-6" strokeWidth={1.5} />}
              <h2 id={plan.id + "-plan"} className="text-2xl font-semibold">{plan.name}</h2>
              <p className={`leading-relaxed ${plan.id === "free" ? "text-fg-secondary-elevated" : ""}`}>{plan.summary}</p>
            </header>
            <ul className="grid gap-3 border-t border-border-strong pt-5" role="list">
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

      <Link href="/browse" className={`${accountSecondaryButtonClass} self-center`}>
        <LibraryBig aria-hidden="true" className="size-4" /> Browse the texts <ArrowRight aria-hidden="true" className="size-4" />
      </Link>
    </main>
  );
}
