import type { Metadata } from "next";
import { Suspense } from "react";
import { pageFrame } from "@/app/components/page-frame";
import { PageHeader } from "@/app/components/page-header";
import { Skeleton } from "@/app/components/skeleton";
import { loadAccountShell } from "@/lib/account-shell";
import { noindexPublicMetadata } from "@/lib/public-page-metadata";
import { parseReference } from "@/lib/references";
import { findCatalogBook, loadChapter } from "@/lib/scripture";
import { TranslationComparison } from "./translation-comparison";

export const metadata: Metadata = noindexPublicMetadata("Compare Bible translations · DrashX", "Read up to four Bible translations and the Hebrew or Greek text lined up verse by verse.", "/research/translations");
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const text = (value: string | string[] | undefined) => typeof value === "string" ? value.trim().slice(0, 200) : "";

export default function Page({ searchParams }: Props) {
  return <main className={pageFrame("full")}>
    <PageHeader title="Compare translations" back={{ href: "/research/resources", label: "Back to Resources" }} />
    <Suspense fallback={<div aria-busy="true" className="grid gap-3"><Skeleton className="h-11 w-full max-w-md" /><Skeleton className="h-11 w-full" /><Skeleton className="h-96 w-full" /></div>}><Comparison searchParams={searchParams} /></Suspense>
  </main>;
}

async function Comparison({ searchParams }: Props) {
  const query = await searchParams, at = text(query.at), { readerNaming } = await loadAccountShell();
  const ref = at ? parseReference(at) : { slug: "genesis", chapter: 1, verseStart: null }, book = ref && findCatalogBook(ref.slug);
  const chapter = ref && book ? await loadChapter(book.slug, ref.chapter ?? book.chapters[0]) : null;
  return <TranslationComparison key={chapter ? `${chapter.slug}/${chapter.chapter}/${ref?.verseStart}` : at} naming={readerNaming} typed={at} chapter={chapter} verse={ref?.verseStart ?? null} asked={text(query.with)} />;
}
