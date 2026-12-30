import { noindexPublicMetadata } from "@/lib/public-page-metadata";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ReaderSkeleton } from "@/app/components/reader-skeleton";
import { parseReference, referenceHref } from "@/lib/references";
import { findCatalogBook } from "@/lib/scripture";

export const metadata = noindexPublicMetadata("Read Scripture · DrashX","Open a Scripture passage in DrashX.","/read",true);

export default function ReadIndex({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  return (
    <Suspense fallback={<ReaderSkeleton />}>
      <ReferenceRedirect searchParams={searchParams} />
    </Suspense>
  );
}

async function ReferenceRedirect({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }): Promise<never> {
  const { q } = await searchParams;
  const reference = typeof q === "string" && q.length <= 160 ? parseReference(q) : null;
  if (reference && findCatalogBook(reference.slug)?.chapters.includes(reference.chapter ?? 1)) {
    redirect(referenceHref(reference));
  }
  redirect("/read/genesis/1");
}
