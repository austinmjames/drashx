import type { Metadata } from "next";
import { BookOpen } from "lucide-react";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { JsonLd } from "@/app/components/json-ld";
import { PublicBreadcrumbs } from "@/app/components/public-breadcrumbs";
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
    <main id="main" className="mx-auto grid w-full min-w-0 max-w-3xl flex-1 content-start gap-6 px-4 py-8 sm:px-6 sm:py-12">
      <JsonLd value={breadcrumbsData(info.crumbs)} />
      <PublicBreadcrumbs trail={info.crumbs} />
      <header className="grid gap-2">
        <h1 className="font-display text-4xl font-semibold tracking-tight">{info.heading}</h1>
        <p className="text-fg-secondary">{info.original} &amp; English</p>
      </header>
      <div className="grid gap-4 sm:grid-cols-2">
        <figure className="m-0 grid min-w-0 content-start gap-3 rounded-3xl bg-md-surface-container p-5">
          <figcaption className="text-sm font-medium text-fg-secondary">{info.original}</figcaption>
          {info.verse.original ? <blockquote lang={info.book.languageCode === "hbo" ? "he" : info.book.languageCode} dir={info.book.direction} className={`wrap-anywhere text-xl leading-relaxed ${info.book.languageCode === "ar" ? "scripture-ar" : info.book.languageCode === "hbo" ? "scripture-he" : ""}`}>{info.verse.original}</blockquote>
            : <p className="text-sm text-fg-secondary">This verse is omitted in the base edition.</p>}
        </figure>
        <figure className="m-0 grid min-w-0 content-start gap-3 rounded-3xl bg-md-surface-container p-5">
          <figcaption className="text-sm font-medium text-fg-secondary">English · {info.translation}</figcaption>
          {info.verse.translation ? <blockquote lang="en" className="wrap-anywhere text-lg leading-relaxed">{info.verse.translation}</blockquote>
            : <p className="text-sm text-fg-secondary">No translation is available in this edition.</p>}
        </figure>
      </div>
      <Link href={`${info.chapterPath}?v=${info.number}#${encodeURIComponent(info.verse.osisId)}`} className={`${accountSecondaryButtonClass} w-fit`}>
        <BookOpen aria-hidden="true" className="size-4"/> Read the full chapter
      </Link>
    </main>
  );
}
