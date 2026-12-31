import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { JsonLd } from "@/app/components/json-ld";
import { pageFrame } from "@/app/components/page-frame";
import { PageHeader } from "@/app/components/page-header";
import { PublicBreadcrumbs } from "@/app/components/public-breadcrumbs";
import { QuestionList } from "@/app/components/question-list";
import { SampleSpread } from "@/app/components/sample-spread";
import { Skeleton } from "@/app/components/skeleton";
import { findGuide, guideEdition, guidePath, guides } from "@/lib/guides";
import { absoluteUrl, breadcrumbsData, publicMetadata } from "@/lib/public-seo";
import { findCatalogBook, publicReferenceVerse } from "@/lib/scripture";
import { textDirection } from "@/lib/project-tools";
import { GuideAction } from "../guide-action";
import { GuideBlocks } from "../guide-text";

type Props = { params: Promise<{ slug: string }> };
// Guides are ready-made pages, so each has its own first response and there is no loading screen.
export const instant = false;
export function generateStaticParams() { return guides.map(({ slug }) => ({ slug })); }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = findGuide((await params).slug);
  if (!guide) notFound();
  return publicMetadata(guide.metaTitle, guide.description, guidePath(guide.slug));
}

const heading = "text-xl font-semibold tracking-tight sm:text-2xl";
export default async function GuidePage({ params }: Props) {
  const guide = findGuide((await params).slug);
  if (!guide) notFound();
  const { example } = guide, book = example && findCatalogBook(example.book), verse = book && publicReferenceVerse(book, example.chapter, example.verse);
  const trail = [{ name: "Writing guides", path: "/guides" }, { name: guide.title, path: guidePath(guide.slug) }];
  // The first two guides are for everyone. A tradition’s guide never points to another tradition’s.
  const others = guides.slice(0, 2).filter(item => item.slug !== guide.slug);
  const direction = textDirection(book?.languageCode ?? "en");
  return <main className={pageFrame()}>
    <JsonLd value={breadcrumbsData(trail)} />
    <JsonLd value={{ "@context": "https://schema.org", "@type": "Article", headline: guide.title, description: guide.description, datePublished: guide.published, inLanguage: "en", mainEntityOfPage: absoluteUrl(guidePath(guide.slug)), ...(guide.sample ? { image: absoluteUrl(`/marketing/job-study/pages/${guide.sample === "opening" ? "018" : "184"}.webp`) } : {}), author: { "@type": "Organization", name: "DrashX", url: absoluteUrl("/") }, publisher: { "@type": "Organization", name: "DrashX", url: absoluteUrl("/") } }} />
    <PublicBreadcrumbs trail={trail} />
    <article className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-8">
      <PageHeader title={guide.title}>
        {guide.deck && <p className="max-w-prose text-lg leading-7 text-fg-secondary">{guide.deck}</p>}
        <p className="text-sm text-fg-secondary">By DrashX</p>
      </PageHeader>
      {guide.opening.length > 0 && <div className="grid gap-4 text-lg"><GuideBlocks blocks={guide.opening} /></div>}
      {guide.sections.map(section => <section key={section.title} className="grid gap-3">
        <h2 className={heading}>{section.title}</h2>
        <GuideBlocks blocks={section.body} />
        {section.steps && <ol className="grid max-w-prose list-decimal gap-2 ps-6 leading-7">{section.steps.map(step => <li key={step}>{step}</li>)}</ol>}
      </section>)}
      {example && book && verse && <section className="grid gap-3" aria-labelledby="guide-example">
        <h2 id="guide-example" className={heading}>A worked example</h2>
        <div className="grid min-w-0 gap-4 rounded-2xl bg-md-surface-container p-4 sm:p-6">
          <h3 className="font-semibold">{book.title} {example.chapter}:{example.verse}</h3>
          {verse.original && book.languageCode !== "en" && <p lang={direction === "rtl" ? "he" : "grc"} dir={direction} className={direction === "rtl" ? "scripture-he" : "scripture-grc"}>{verse.original}</p>}
          <blockquote className="leading-7">{verse.translation} <cite className="text-sm not-italic text-fg-secondary">{guideEdition(book.slug)}</cite></blockquote>
          <div className="grid gap-1 border-t border-border-subtle pt-4"><p className="text-sm text-fg-secondary">Sample note</p><h4 className="font-semibold">{example.noteTitle}</h4><p className="leading-7">{example.note}</p></div>
        </div>
      </section>}
      {guide.sample && <section className="grid gap-3" aria-labelledby="guide-pages"><h2 id="guide-pages" className={heading}>What the finished pages look like</h2><SampleSpread spread={guide.sample} /></section>}
      {guide.questions.length > 0 && <section className="grid gap-3" aria-labelledby="guide-questions"><h2 id="guide-questions" className={heading}>Common questions</h2><QuestionList questions={guide.questions} /></section>}
    </article>
    {guide.start && <div className="flex flex-wrap gap-2">
      <Suspense fallback={<Skeleton className="h-12 w-48 rounded-full" />}><GuideAction start={guide.start} /></Suspense>
      {findCatalogBook(guide.start.book) && <Link href={`/read/${guide.start.book}/${guide.start.chapter}`} className={`${actionButtonClass("quiet")} min-h-12`}>Read the passage</Link>}
    </div>}
    {guide.resources && <nav aria-label="Related resources" className="grid gap-2 border-t border-border-subtle pt-4">
      <h2 className={heading}>Related resources</h2>
      {guide.resources.map(({ href, label }) => <Link key={href} href={href} prefetch={false} className="inline-flex min-h-11 w-fit max-w-full items-center wrap-anywhere underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring">{label}</Link>)}
    </nav>}
    <nav aria-label="More guides" className="grid gap-1 border-t border-border-subtle pt-4">
      {others.map(item => <Link key={item.slug} href={guidePath(item.slug)} className="inline-flex min-h-11 w-fit max-w-full items-center wrap-anywhere underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring">{item.title}</Link>)}
    </nav>
  </main>;
}
