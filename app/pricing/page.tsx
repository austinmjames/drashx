import { publicMetadata } from "@/lib/public-page-metadata";
import {Suspense} from "react";
import {ProWaitlistEntry} from "./pro-waitlist-entry";
import {LandingReferralReminder} from "@/app/components/landing-referral-reminder";
import { annualDiscountMonths, annualEquivalentUsd, annualSavingsUsd, proPlanFeatures, proPricing } from "@/lib/plan-preview";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { infoPillClass } from "@/app/components/neutral-pill";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Check, Gem, LibraryBig, Tag } from "lucide-react";

const description =
  "Find out what stays free on DrashX and what Pro will add for collaborative commentary and book printing. Pro is planned at $12 monthly or $120 annually per author.";

export const metadata: Metadata = publicMetadata("Pricing · DrashX", description, "/pricing");

const plans = [
  {
    id: "free",
    name: "Free",
    summary: "For writing and studying Scripture, with the essential tools kept free.",
    features: [
      "Read, search, and study every available text",
      "One project with one collaborator",
      "Create, read, and edit your own commentary and notes",
      "50,000 characters per article",
      "Editable Word (.docx) export stays free",
      "Two formatted book PDF exports per month, one standard book size, with a Created with DrashX credit page",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    summary: "A subscription for each author account, not each project.",
    features: ["Everything in Free", ...proPlanFeatures.map(({ name }) => name)],
  },
] as const;

export default function PricingPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6 md:py-10">
      <Suspense fallback={null}><LandingReferralReminder landing="/pricing"/></Suspense>
      <header className="grid justify-items-center gap-2 text-center">
        <h1 className="flex items-center gap-2 text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
          <Tag aria-hidden="true" className="size-6 shrink-0 text-fg-secondary" /> Pricing
        </h1>
        <p className="max-w-prose text-pretty text-base leading-relaxed text-fg-secondary">
          Start writing for free. Reading, research, writing your own commentary, access to your saved work, and editable Word export are core features that will stay free. Pro will add expanded collaboration and advanced publishing options.
        </p>
        <p className="max-w-prose text-sm leading-relaxed text-fg-secondary">The Free and Pro tiers below describe the planned limits once Pro launches. No billing or new export limits are active today. Collaboration is currently uncapped. The future two-export monthly limit and standard book size apply to formatted print PDFs, not editable Word files.</p>
      </header>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
        {plans.map((plan) => (
          <section
            key={plan.id}
            aria-labelledby={plan.id + "-plan"}
            className={`flex min-w-0 flex-col gap-4 rounded-3xl border p-4 text-fg-primary md:p-6 ${plan.id === "free" ? "border-transparent bg-md-surface-container" : "border-border-strong bg-surface"}`}
          >
            <header className="flex flex-col gap-2">
              {plan.id === "free" ? <BookOpen aria-hidden="true" className="size-6" /> : <Gem aria-hidden="true" className="size-6" />}
              <div className="flex flex-wrap items-center gap-2">
                <h2 id={plan.id + "-plan"} className="text-2xl font-semibold">{plan.name}</h2>
                {plan.id === "pro" && <span className={infoPillClass}>Coming soon</span>}
              </div>
              <p className="leading-relaxed text-fg-secondary-elevated">{plan.summary}</p>
            </header>
            {plan.id === "pro" ? <div className="grid gap-2 rounded-2xl bg-md-surface-container p-3 text-fg-primary" aria-label="Announced Pro prices">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className="text-2xl font-semibold tabular-nums">${proPricing.monthlyUsd}<span className="text-sm font-normal"> / month</span></span>
                <span className="text-sm text-fg-secondary">Per author</span>
              </div>
              <div className="grid gap-1 border-t border-border-subtle pt-2">
                <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <span className="text-2xl font-semibold tabular-nums">${proPricing.annualUsd}<span className="text-sm font-normal"> / year</span></span>
                  <span className={infoPillClass}>Save ${annualSavingsUsd}</span>
                </div>
                <p className="text-sm leading-relaxed text-fg-secondary">Equivalent to ${annualEquivalentUsd}/month, billed annually. {annualDiscountMonths} months free compared with 12 monthly payments.</p>
              </div>
              <p className="text-xs text-fg-secondary">Announced US prices · not billed yet</p>
            </div> : <p className="text-2xl font-semibold tabular-nums">$0</p>}
            <ul className="grid gap-3 border-t border-border-strong pt-4" role="list">
              {plan.features.map((feature) => (
                <li key={feature} className="flex min-w-0 items-start gap-3">
                  <Check aria-hidden="true" className="mt-1 size-4 shrink-0" />
                  <span className="min-w-0 wrap-break-word leading-relaxed">{feature}</span>
                </li>
              ))}
            </ul>
            {plan.id === "pro" && <Suspense fallback={null}><ProWaitlistEntry/></Suspense>}
          </section>
        ))}
      </div>

      <p className="mx-auto max-w-prose text-sm leading-relaxed text-fg-secondary">
        Planned cancellation policy: keep Pro until the paid term ends. Existing manuscripts and images remain readable and exportable; an article above the Free limit can still be edited without growing. New image uploads require Pro.
      </p>

      <Link href="/browse" className={`${accountSecondaryButtonClass} self-center`}>
        <LibraryBig aria-hidden="true" className="size-4" /> Browse the texts <ArrowRight aria-hidden="true" className="size-4" />
      </Link>
    </main>
  );
}
