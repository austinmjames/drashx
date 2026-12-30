import { pageFrame } from "@/app/components/page-frame";
import { noindexPublicMetadata } from "@/lib/public-page-metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PassageList } from "../passage-list";
import { PageHeader } from "@/app/components/page-header";
import { Skeleton } from "@/app/components/skeleton";
import { StatusNotice } from "@/app/components/status-notice";
import { loadAccountShell } from "@/lib/account-shell";
import { readerBookName, type ReaderNaming } from "@/lib/reader-names";
import { parseReference } from "@/lib/references";
import { PublicVerseLink } from "@/app/components/public-verse-link";
import { spanEnd, spanLabel, spansOverlap, type Span } from "@/lib/related-passages";
import { passageText, relatedPassages } from "@/lib/related-passages-server";
import { loadOpeningTradition } from "@/lib/timeline-religion-server";
import { collectionForTradition, hasRelatedCollectionData, parseRelatedCollection, relatedCollectionHref, relatedCollectionLabel, relatedTraditions, type RelatedCollection } from "@/lib/related-passage-collection";
import { PassageSearch } from "./passage-search";

export const metadata: Metadata = noindexPublicMetadata("Related passages · DrashX", "Find linked Scripture passages and cross-references.", "/research/passages");
type Props = { searchParams: Promise<{ q?: string | string[]; collection?: string | string[] }> };
const heading = "text-sm font-medium text-fg-secondary", link = "underline underline-offset-4";
const wait = <div aria-busy="true" className="grid gap-3"><Skeleton className="h-11 w-full" /><Skeleton className="h-24 w-full" /><Skeleton className="h-64 w-full" /></div>;
const MOST_VERSES = 20;

export default function Page({ searchParams }: Props) {
  return <main className={pageFrame()}>
    <PageHeader title="Related passages" back={{ href: "/research/resources", label: "Back to Resources" }} />
    <Suspense fallback={wait}><Passages searchParams={searchParams} /></Suspense>
  </main>;
}

async function Passages({ searchParams }: Props) {
  const { q, collection: rawCollection } = await searchParams, query = typeof q === "string" ? q.trim().slice(0, 100) : "", ref = query ? parseReference(query) : null;
  const explicit = parseRelatedCollection(rawCollection);
  const [{ readerNaming }, tradition] = await Promise.all([loadAccountShell(), explicit ? Promise.resolve("") : loadOpeningTradition(relatedTraditions)]);
  const collection = explicit ?? collectionForTradition(tradition);
  const at: Span | null = ref?.chapter && ref.verseStart ? { osis: ref.osis, chapter: ref.chapter, verse: ref.verseStart, endChapter: ref.chapter, endVerse: Math.min(ref.verseEnd ?? ref.verseStart, ref.verseStart + MOST_VERSES - 1) } : null;
  const text = at && passageText(at, 3);
  return <>
    <PassageSearch query={query} collection={collection} explicit={explicit} />
    {query && !at && <StatusNotice tone="warning">{ref ? "Add a verse number, such as " : "Enter a verse, such as "}<Link className={link} href={relatedCollectionHref(ref ? `${ref.title} ${ref.chapter ?? 1}:1` : "Isaiah 40:3", explicit)}>{ref ? `${readerBookName(readerNaming, ref.slug, ref.title)} ${ref.chapter ?? 1}:1` : "Isaiah 40:3"}</Link>.</StatusNotice>}
    {at && (text?.verses.length ? <Results at={at} naming={readerNaming} collection={collection} query={query} /> : <p role="status" className="rounded-2xl bg-md-surface-container p-4 text-sm">That verse isn’t in this library’s Hebrew Bible or New Testament.</p>)}
  </>;
}

function Results({ at, naming, collection, query }: { at: Span; naming: ReaderNaming; collection: RelatedCollection; query: string }) {
  const { parallels, quotations, references } = relatedPassages(at, collection), fromTanakh = passageText(at, 1)?.lang === "he";
  return <>
    {!parallels.some(item => spansOverlap(item, at)) && <PassageList label="Your passage" naming={naming} passages={[at]} />}
    {!parallels.length && !quotations.length && !references.length && <p role="status" className="text-sm text-fg-secondary">{collection === "all" ? "No related passages are listed for this verse." : <>{hasRelatedCollectionData(collection) ? `No related passages in ${relatedCollectionLabel(collection)} are listed for this verse.` : `Related links for ${relatedCollectionLabel(collection)} have not been added yet.`} <Link className={link} href={relatedCollectionHref(query, "all")}>Show all collections</Link>.</>}</p>}
    {parallels.length > 0 && <section aria-labelledby="parallels" className="grid min-w-0 gap-2">
      <h2 id="parallels" className={heading}>Gospel parallels</h2>
      <Parallels passages={parallels} naming={naming} />
    </section>}
    {quotations.length > 0 && <section aria-labelledby="quotations" className="grid min-w-0 gap-2">
      <h2 id="quotations" className={heading}>{fromTanakh ? "Quoted or echoed in the New Testament" : "Quotes or echoes the Tanakh"}</h2>
      <PassageList label="Quotations" naming={naming} passages={quotations} />
    </section>}
    {references.length > 0 && <section aria-labelledby="references" className="grid min-w-0 gap-2">
      <h2 id="references" className={heading}>Cross-references</h2>
      <PassageList label="Cross-references" naming={naming} passages={references} />
    </section>}
    <p className="text-xs text-fg-secondary">Links are other people’s study notes, not proof that one text depends on another. Sources: <a className={link} href="https://www.openbible.info/labs/cross-references/" target="_blank" rel="noreferrer">OpenBible.info</a> (<a className={link} href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY</a>), <a className={link} href="https://ebible.org/web/" target="_blank" rel="noreferrer">World English Bible</a> notes and <a className={link} href="https://www.gutenberg.org/ebooks/36264" target="_blank" rel="noreferrer">Robertson’s 1922 harmony</a>.</p>
  </>;
}

/** Side by side when there is room, one after another on a phone. */
function Parallels({ passages, naming }: { passages: readonly Span[]; naming: ReaderNaming }) {
  const columns = Math.min(new Set(passages.map(at => at.osis)).size, 4);
  const byGospel = [...Map.groupBy(passages, at => at.osis).values()];
  return <div className={`grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 ${columns === 2 ? "md:grid-cols-2" : columns === 3 ? "md:grid-cols-3" : "md:grid-cols-2 lg:grid-cols-4"}`}>
    {byGospel.map(group => <article key={group[0].osis} className="grid min-w-0 content-start gap-3 rounded-2xl bg-md-surface-container p-4">{group.map((at, i) => {
      const text = passageText(at, MOST_VERSES);
      return text && <div key={i} className="grid min-w-0 gap-1">
        <h3><PublicVerseLink slug={text.slug} chapter={at.chapter} verse={at.verse} end={spanEnd(at)} className="inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring">{spanLabel(at, readerBookName(naming, text.slug, text.title))}</PublicVerseLink></h3>
        <p className="leading-relaxed">{text.verses.map(verse => <span key={verse.id}><sup className="me-1 text-fg-secondary">{verse.label}</sup>{verse.english} </span>)}</p>
        {text.more && <PublicVerseLink slug={text.slug} chapter={at.chapter} verse={at.verse} end={spanEnd(at)} className="inline-flex min-h-11 items-center text-sm text-fg-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring">Read the rest</PublicVerseLink>}
      </div>;
    })}</article>)}
  </div>;
}
