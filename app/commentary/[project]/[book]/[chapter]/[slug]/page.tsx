import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { JsonLd } from "@/app/components/json-ld";
import { Skeleton } from "@/app/components/skeleton";
import { loadPublishedCommentary } from "@/lib/load-published-commentary";
import { parsePublishedCommentaryRoute, publishedCommentaryJsonLd, publishedCommentarySeo } from "@/lib/public-commentary";
import { absoluteUrl, publicMetadata } from "@/lib/public-seo";

type Params = Promise<{ project: string; book: string; chapter: string; slug: string }>;

async function published(params: Params) {
  const route = await params;
  const parsed = parsePublishedCommentaryRoute(route.project, route.book, route.chapter, route.slug);
  if (!parsed) return null;
  return loadPublishedCommentary(parsed.project, parsed.book, parsed.chapter, parsed.slug);
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const page = await published(params);
  if (!page) return { title: "Commentary · DrashX", robots: { index: false, follow: false } };
  const seo = publishedCommentarySeo(page);
  return publicMetadata(seo.title, seo.description, seo.path, seo.image, `${page.title} preview`);
}

async function PublishedPage({ params }: { params: Params }) {
  const page = await published(params);
  if (!page) notFound();
  const seo = publishedCommentarySeo(page);
  return <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-8 md:px-6">
    <JsonLd value={publishedCommentaryJsonLd(page, absoluteUrl(seo.path))} />
    <p className="text-sm text-fg-secondary">{page.reference}</p>
    <h1 className="font-display text-3xl font-semibold wrap-anywhere">{page.title}</h1>
    <p className="text-sm text-fg-secondary">{page.project_title}{page.author_name ? ` · ${page.author_name}` : ""}</p>
    <article className="whitespace-pre-wrap text-base leading-7 wrap-anywhere">{page.body}</article>
    <p><Link href={`/read/${page.book_slug}/${page.chapter}`} className="inline-flex min-h-11 items-center font-medium text-md-primary">Read {page.reference}</Link></p>
  </main>;
}

export default function Page({ params }: { params: Params }) {
  return <Suspense fallback={<main aria-busy="true" className="mx-auto w-full max-w-3xl p-4"><Skeleton className="h-40 w-full" /></main>}>
    <PublishedPage params={params} />
  </Suspense>;
}
