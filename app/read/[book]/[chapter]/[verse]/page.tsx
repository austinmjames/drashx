import {Suspense} from "react";
import {PublicWritingCTA} from "@/app/components/public-writing-cta";
import { pageFrame } from "@/app/components/page-frame";
import type { Metadata } from "next";
import { BookOpen, Columns3 } from "lucide-react";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { JsonLd } from "@/app/components/json-ld";
import { PublicVerseLink } from "@/app/components/public-verse-link";
import { PublicBreadcrumbs } from "@/app/components/public-breadcrumbs";
import { comparisonHref } from "@/lib/translation-comparison";
import { breadcrumbsData, publicMetadata, verseSeo } from "@/lib/public-seo";

type Params = { params: Promise<{ book: string; chapter: string; verse: string }> };

export async function generateMetadata({params}: Params): Promise<Metadata> {
  const {book,chapter,verse} = await params;
  const info = verseSeo(book,chapter,verse);
  if (!info) notFound();
  return publicMetadata(info.title,info.description,info.path,info.image,`${info.heading} verse preview`);
}

export default async function ReadVerse({params}: Params) {
  const {book,chapter,verse} = await params;
  const info = verseSeo(book,chapter,verse);
  if (!info) notFound();
  if (book !== info.book.slug || chapter !== String(info.chapter) || verse !== String(info.number)) permanentRedirect(info.path);
  return (
    <main id="main" className={pageFrame()}>
      <JsonLd value={breadcrumbsData(info.crumbs)} />
      <PublicBreadcrumbs trail={info.crumbs} />
      <header className="grid gap-2">
        <h1 className="font-display text-4xl font-semibold tracking-tight">{info.heading}</h1>
        <p className="text-fg-secondary">{info.languages}</p>
      </header>
      <div className="grid gap-4 sm:grid-cols-2">
        <figure className="m-0 grid min-w-0 content-start gap-3 rounded-3xl bg-md-surface-container p-5">
          <figcaption className="text-sm font-medium text-fg-secondary">{info.book.work === "book-of-mormon" ? "English · 1830 edition" : info.original}</figcaption>
          {info.verse.original ? <blockquote lang={info.book.languageCode === "hbo" ? "he" : info.book.languageCode} dir={info.book.direction} className={`wrap-anywhere text-xl leading-relaxed ${info.book.languageCode === "ar" ? "scripture-ar" : info.book.languageCode === "hbo" ? "scripture-he" : ""}`}>{info.verse.original}</blockquote>
            : <p className="text-sm text-fg-secondary">This verse is omitted in the base edition.</p>}
        </figure>
        <figure className="m-0 grid min-w-0 content-start gap-3 rounded-3xl bg-md-surface-container p-5">
          <figcaption className="text-sm font-medium text-fg-secondary">English · {info.translation}</figcaption>
          {info.verse.translation ? <blockquote lang="en" className="wrap-anywhere text-lg leading-relaxed">{info.verse.translation}</blockquote>
            : <p className="text-sm text-fg-secondary">No translation is available in this edition.</p>}
        </figure>
      </div>
      <div className="flex min-w-0 flex-wrap gap-2">
      <PublicVerseLink slug={info.book.slug} chapter={info.chapter} verse={info.number} className={`${accountSecondaryButtonClass} w-fit`}>
        <BookOpen aria-hidden="true" className="size-4"/> Read the full chapter
      </PublicVerseLink>
      {(info.book.work === "tanakh" || info.book.work === "nt") && <Link href={comparisonHref(`${info.book.slug.replaceAll("-", " ")} ${info.chapter}:${info.number}`)} prefetch={false} className={`${accountSecondaryButtonClass} w-fit`}>
        <Columns3 aria-hidden="true" className="size-4"/> Compare translations
      </Link>}
      </div>
      <Suspense fallback={null}><PublicWritingCTA book={info.book.slug} chapter={info.chapter} verse={info.number}/></Suspense>
    </main>
  );
}
