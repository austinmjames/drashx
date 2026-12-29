import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Suspense } from "react";
import { infoPillClass } from "@/app/components/neutral-pill";
import { JsonLd } from "@/app/components/json-ld";
import { QuestionList } from "@/app/components/question-list";
import { SampleSpread } from "@/app/components/sample-spread";
import { Skeleton } from "@/app/components/skeleton";
import { audiencePages, audiencePath, AUDIENCES, type Audience } from "@/lib/audience-pages";
import { absoluteUrl } from "@/lib/public-page-metadata";
import { findCatalogBook, publicReferenceVerse } from "@/lib/scripture";
import { AudienceAction } from "./audience-action";
import { AudienceProof } from "./audience-proof";

const shell = "mx-auto w-full max-w-6xl min-w-0 px-4 sm:px-8";
const heading = "font-display text-balance text-2xl font-semibold tracking-[-0.03em] sm:text-3xl";
export function AudienceLanding({ audience }: { audience: Audience }) {
  const page = audiencePages[audience], book = findCatalogBook(page.verse.book), verse = book && publicReferenceVerse(book, page.verse.chapter, page.verse.verse);
  return <main id="main" className="flex w-full min-w-0 flex-1 flex-col gap-12 bg-canvas py-10 sm:gap-16 sm:py-14">
    <JsonLd value={{ "@context": "https://schema.org", "@type": "WebApplication", name: "DrashX", url: absoluteUrl(audiencePath(audience)), description: page.description, applicationCategory: "EducationalApplication", operatingSystem: "Any", browserRequirements: "Requires a modern web browser", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } }} />
    <section className={`${shell} text-center`} aria-labelledby="audience-title">
      <p className={infoPillClass}>{page.label}</p>
      <h1 id="audience-title" className="mx-auto mt-4 max-w-3xl font-display text-balance text-[clamp(2.1rem,4.5vw,3.5rem)] leading-[1.08] font-semibold tracking-[-0.04em]">{page.title}</h1>
      <p className="mx-auto mt-4 max-w-[36rem] text-pretty leading-7 text-fg-secondary sm:text-lg sm:leading-8">{page.description}</p>
      <div className="mt-6 flex justify-center"><Suspense fallback={<Skeleton className="h-12 w-44 rounded-full" />}><AudienceAction audience={audience} /></Suspense></div>
    </section>
    {book && verse && <section className={shell} aria-labelledby="proof-title">
      <h2 id="proof-title" className={heading}>{page.proofTitle}</h2>
      <AudienceProof audience={audience} reference={`${book.title} ${page.verse.chapter}:${page.verse.verse}`} href={`/read/${book.slug}/${page.verse.chapter}`} hebrew={book.work === "tanakh"} edition={book.work === "tanakh" ? "JPS 1917" : "World English Bible"} original={verse.original} english={verse.translation} />
      {audience === "authors" && <figure className="mt-3 grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-4 sm:p-6">
        <Image src="/marketing/gallery/parallel-text.webp" alt="A sample printed page: a chapter article, Genesis 1:1 in Hebrew and English, and commentary below it." width={672} height={547} sizes="(min-width: 768px) 42rem, 100vw" className="mx-auto h-auto w-full max-w-2xl rounded-lg border border-border-subtle" />
        <figcaption className="text-center text-sm text-fg-secondary">A page from an exported sample manuscript.</figcaption>
      </figure>}
    </section>}
    <section className={shell} aria-labelledby="steps-title">
      <h2 id="steps-title" className={heading}>How it works</h2>
      <ol className="mt-5 grid gap-2 sm:grid-cols-3">{page.steps.map(step => <li key={step.title} className="min-w-0 rounded-2xl bg-md-surface-container p-4"><h3 className="font-semibold">{step.title}</h3><p className="mt-1 text-sm leading-6 text-fg-secondary">{step.body}</p></li>)}</ol>
    </section>
    <section className={shell} aria-labelledby="example-title">
      <h2 id="example-title" className={heading}>{page.example.title}</h2>
      <div className="mt-4 grid max-w-prose gap-4 leading-7">{page.example.body.map(text => <p key={text}>{text}</p>)}</div>
    </section>
    <section className={shell} aria-labelledby="pages-title">
      <h2 id="pages-title" className={heading}>What a finished book looks like</h2>
      <div className="mt-5"><SampleSpread spread={page.sample} /></div>
    </section>
    <section className={shell} aria-labelledby="questions-title">
      <h2 id="questions-title" className={heading}>Common questions</h2>
      <div className="mt-5"><QuestionList questions={page.questions} /></div>
    </section>
    <nav className={shell} aria-label="More about DrashX"><ul className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container p-1">
      {[...AUDIENCES.filter(item => item !== audience).map(item => ({ href: audiencePath(item), label: audiencePages[item].label })), { href: "/guides", label: "Writing guides" }, { href: "/help/user-guide", label: "User guide" }].map(item => <li key={item.href}><Link href={item.href} className="flex min-h-12 items-center justify-between gap-3 rounded-xl px-3 font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">{item.label}<ArrowRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:-scale-x-100" /></Link></li>)}
    </ul></nav>
  </main>;
}
