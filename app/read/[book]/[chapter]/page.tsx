import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { greekFont, hebrewFont } from "@/lib/fonts";
import { parseVerseQuery } from "@/lib/reader-types";
import { findCatalogBook, loadChapter, pickerDivisions } from "@/lib/scripture";
import { Reader } from "./reader";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ book: string; chapter: string }>;
}): Promise<Metadata> {
  const { book, chapter } = await params;
  const catalogBook = findCatalogBook(book);
  const title = catalogBook ? `${catalogBook.title} ${chapter}` : "Read";
  return { title: `${title} · DrashX` };
}

export default function ReadPage({
  params,
  searchParams,
}: {
  params: Promise<{ book: string; chapter: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-6xl px-6 py-16">Loading the chapter…</main>}>
      <Chapter params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Chapter({
  params,
  searchParams,
}: {
  params: Promise<{ book: string; chapter: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { book, chapter } = await params;
  const query = await searchParams;
  const number = Number(chapter);
  const loaded = await loadChapter(book, number);
  if (!loaded) notFound();
  const verse = typeof query.v === "string" ? query.v : undefined;

  return (
    <main className="flex flex-1 flex-col">
      <Reader
        key={`${loaded.slug}-${loaded.chapter}-${verse ?? ""}`}
        initial={loaded}
        divisions={pickerDivisions()}
        highlight={parseVerseQuery(verse)}
        hebrewClass={hebrewFont.className}
        greekClass={greekFont.className}
      />
    </main>
  );
}
