import {countFeatureUse} from "@/lib/feature-use-server";
import { pageFrame } from "@/app/components/page-frame";
import { noindexPublicMetadata } from "@/lib/public-page-metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { Suspense } from "react";
import { createClient } from "@supabase/supabase-js";
import { InformationPageHeading } from "@/app/components/information-page-heading";
import { Skeleton } from "@/app/components/skeleton";
import { loadAccountShell } from "@/lib/account-shell";
import { readerBookName } from "@/lib/reader-names";
import { findCatalogBook, publicBooks } from "@/lib/scripture";
import { supabaseEnv } from "@/lib/supabase/env";
import { parseWordQuery, parseWordResults, wordQueryState, type WordQuery, type WordResults } from "@/lib/word-search";
import { WordSearchForm } from "./search-form";
import { WordSearchResults } from "./results";

export const metadata: Metadata = noindexPublicMetadata("Word search · DrashX", "Look up Scripture words and explore original-language references.", "/research/words");
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const wait = <div aria-busy="true" aria-label="Searching" className="grid gap-3"><Skeleton className="h-28 w-full" />{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-24 w-full" />)}</div>;

export default function Page(props: Props) {
  if (process.env.DRASHX_WORD_SEARCH_ENABLED !== "1") notFound();
  return <main className={pageFrame()}>
    <InformationPageHeading title="Word search" back={{ href: "/research/resources", label: "Back to Resources" }} />
    <Suspense fallback={wait}><Search {...props} /></Suspense>
  </main>;
}
async function Search({ searchParams }: Props) {
  const query = parseWordQuery(await searchParams), state = wordQueryState(query), account = await loadAccountShell(), naming = account.readerNaming;
  await countFeatureUse("words");
  const books = publicBooks().filter(book => book.work === (query.language === "he" ? "tanakh" : "nt"));
  const name = (slug: string, title: string) => { const book = findCatalogBook(slug); return book ? readerBookName(naming, book.slug, book.title) : title; };
  const { after, ...identity } = query, key = JSON.stringify(identity);
  return <>
    <WordSearchForm key={key} query={query} open={state === "empty" && Boolean(query.word)} books={books.map(book => ({ value: book.slug, label: name(book.slug, book.title) }))} />
    {state === "unreadable" ? <p role="status" className="text-sm">Enter the word in Hebrew or Greek letters. For a Strong’s number, use the <Link className="underline underline-offset-4" href="/search/concordance">concordance</Link>.</p> :
      state === "ready" && <Suspense key={`${key}:${after}`} fallback={wait}><Results query={query} signedIn={account.signedIn} names={Object.fromEntries(books.map(book => [book.slug, name(book.slug, book.title)]))} /></Suspense>}
    <p className="text-xs text-fg-secondary">Word data comes from the OpenScriptures Hebrew Bible and MorphGNT. <Link className="inline-flex min-h-11 items-center gap-1 underline underline-offset-4" href="/legal/attributions">See sources<ChevronRight aria-hidden="true" className="size-3 rtl:-scale-x-100" /></Link></p>
  </>;
}
async function Results({ query, names, signedIn }: { query: WordQuery; names: Record<string, string>;signedIn:boolean }) {
  const { url, key, configured } = supabaseEnv();
  let results: WordResults | null = null;
  if (configured) {
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await db.rpc("search_words", { p_language: query.language === "he" ? "hbo" : "grc", p_match: query.match, p_word: query.word, p_filters: query.filters, p_book: query.book, p_after: query.after }).abortSignal(AbortSignal.timeout(5000));
    results = error ? null : parseWordResults(data);
  }
  return <WordSearchResults query={query} results={results} names={names} signedIn={signedIn}/>;
}
