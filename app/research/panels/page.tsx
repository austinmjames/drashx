import { noindexPublicMetadata } from "@/lib/public-page-metadata";
import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/app/components/page-header";
import { Skeleton } from "@/app/components/skeleton";
import { loadAccountShell } from "@/lib/account-shell";
import type { PanelPlace } from "@/lib/research-panels";
import { parseReference } from "@/lib/references";
import { findCatalogBook } from "@/lib/scripture";
import { ResearchPanels } from "./research-panels";

export const metadata: Metadata = noindexPublicMetadata("Two passages · DrashX", "Read and compare two Scripture passages side by side.", "/research/panels");
type Query = Record<string, string | string[] | undefined>;
const text = (value: string | string[] | undefined) => typeof value === "string" ? value.slice(0, 100) : "";

function place(value: string): PanelPlace | null {
  const ref = value ? parseReference(value.replaceAll("-", " ")) ?? parseReference(value) : null, book = ref && findCatalogBook(ref.slug);
  if (!book) return null;
  const chapter = ref.chapter ?? book.chapters[0];
  return book.chapters.includes(chapter) ? { slug: book.slug, chapter, verse: ref.verseStart } : null;
}

export default function Page({ searchParams }: { searchParams: Promise<Query> }) {
  return <main className="mx-auto grid w-full min-w-0 max-w-7xl grid-cols-[minmax(0,1fr)] content-start gap-2 px-2 py-2 sm:px-6">
    <Suspense fallback={<div aria-busy="true" className="grid gap-2"><PageHeader title="Two passages" back={{ href: "/research/resources", label: "Back to Resources" }} /><div className="grid gap-2 md:grid-cols-2"><Skeleton className="h-72 w-full" /><Skeleton className="h-72 w-full" /></div></div>}><Panels searchParams={searchParams} /></Suspense>
  </main>;
}
async function Panels({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams, { readerNaming } = await loadAccountShell();
  const left = place(text(query.left)) ?? { slug: "genesis", chapter: 1, verse: null }, right = place(text(query.right)) ?? left;
  return <ResearchPanels naming={readerNaming} start={{ linked: query.linked !== "0", left, right, moved: null }}
    startTexts={{ left: text(query["left-text"]) || "original", right: text(query["right-text"]) || "translation" }} />;
}
