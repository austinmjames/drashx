import {countFeatureUse} from "@/lib/feature-use-server";
import { DXT_EXACT_REVIEWED_BOOKS } from "@/data/dxt-exact-reviewed-books";
import Link from "next/link";
import {notFound} from "next/navigation";
import {Suspense} from "react";
import {PageHeader} from "@/app/components/page-header";
import {pageFrame} from "@/app/components/page-frame";
import {Skeleton} from "@/app/components/skeleton";
import {DisclosureSummary} from "@/app/components/disclosure-summary";
import {StatusNotice} from "@/app/components/status-notice";
import {findCatalogBook} from "@/lib/scripture";
import {editionDisplayUnits} from "@/lib/scripture-edition";
import {loadPublishedEditionChapter,scriptureEditionsEnabled} from "@/lib/scripture-edition-server";
import {noindexPublicMetadata} from "@/lib/public-page-metadata";

type Params=Promise<{book:string;chapter:string;edition:string}>;
export async function generateMetadata({params}:{params:Params}){
  const {book:slug,chapter,edition}=await params;const book=findCatalogBook(slug);
  const heading=book&&/^\d+$/.test(chapter)?`${book.title} ${chapter}`:"Scripture";
  return noindexPublicMetadata(`${heading} · Translation edition · DrashX`,"Read a sourced translation edition and its footnotes.",`/read/${encodeURIComponent(slug)}/${encodeURIComponent(chapter)}/edition/${encodeURIComponent(edition)}`);
}
export default function Page({params}:{params:Params}){
  if(!scriptureEditionsEnabled())notFound();
  return <Suspense fallback={<main className={pageFrame("reading")}><Skeleton className="h-12 w-56"/><Skeleton className="mt-5 h-80"/></main>}><Content params={params}/></Suspense>;
}
async function Content({params}:{params:Params}){
  if(!scriptureEditionsEnabled())notFound();
  const {book:slug,chapter:raw,edition}=await params;const book=findCatalogBook(slug);
  const number=Number(raw);
  if(!book||!/^\d+$/.test(raw)||!book.chapters.includes(number))notFound();
  const back=`/read/${book.slug}/${number}?resume=0`;
  const result=await loadPublishedEditionChapter(book,number,edition);
  if(result.status==="missing")notFound();
  if(result.status==="unavailable")return <main className={pageFrame("reading")}><PageHeader title="Translation edition" back={{href:back,label:"Back to reader"}}/><StatusNotice tone="error">This edition is temporarily unavailable. Your default Scripture text is unchanged.</StatusNotice><Link className="text-md-primary underline" href={back}>Return to original text</Link></main>;
  await countFeatureUse("reader");
  const content=result.chapter,units=editionDisplayUnits(content);
  const witness=DXT_EXACT_REVIEWED_BOOKS.find(work=>work.id===book.work)?.original;
  return <main className={pageFrame("reading")} data-source-edition={content.edition.slug}>
    <PageHeader title={`${book.title} ${number}`} back={{href:back,label:"Back to reader"}}/>
    <div className="mb-4 grid min-w-0 gap-1"><h2 className="text-lg font-medium">{content.edition.title}</h2><p className="text-sm text-fg-secondary">Edition numbering and notes are retained, including passages with different or missing original witnesses.</p>
      {content.chapter.headingAnchors?.map(anchor=><div key={anchor.osisId}><span className="text-xs text-fg-secondary">Original heading · <bdi>{anchor.osisId}</bdi></span><p lang={book.languageCode} dir={book.direction} className="whitespace-pre-wrap wrap-anywhere leading-loose">{anchor.original}</p></div>)}
      {content.chapter.heading&&<p className="whitespace-pre-wrap wrap-anywhere text-sm font-medium">{content.chapter.heading}</p>}
    </div>
    <ol className="min-w-0 divide-y divide-border-subtle">
      {units.map(unit=><li key={unit.id} className="grid min-w-0 gap-2 py-4">
        <h3 className="text-xs font-medium text-fg-secondary" dir="auto">{unit.ref}</h3>
        {unit.anchors.map(anchor=><div key={anchor.osisId} className="grid min-w-0 gap-1">
          <span className="text-xs text-fg-secondary">Original source · <bdi>{anchor.osisId}</bdi></span>
          {anchor.repeat?<p className="text-xs text-fg-secondary">Shared original passage; see {anchor.firstUnitRef}.</p>:anchor.omitted?<p className="text-sm text-fg-secondary">Not in this original source edition.</p>:<p lang={book.languageCode} dir={book.direction} className="whitespace-pre-wrap wrap-anywhere text-base leading-loose">{anchor.original}</p>}
        </div>)}
        {unit.alignment==="variant"&&<p className="rounded-lg bg-md-surface-container px-3 py-2 text-sm text-fg-secondary">{unit.variantNote}</p>}
        <p lang="en" dir="ltr" className="scripture-en whitespace-pre-wrap wrap-anywhere">{unit.body}</p>
        {unit.notes.length>0&&<details className="min-w-0 text-sm"><DisclosureSummary>Footnotes ({unit.notes.length})</DisclosureSummary><ol className="grid min-w-0 gap-3 ps-4">{unit.notes.map(note=><li key={note.id} className="grid min-w-0 gap-1">
          {(note.title||note.label)&&<p className="font-medium wrap-anywhere">{note.title??note.label}</p>}
          {note.anchor&&<p className="text-xs text-fg-secondary wrap-anywhere">On: {note.anchor}</p>}
          <p className="whitespace-pre-wrap wrap-anywhere">{note.body}</p>
          {note.sources.length>0&&<p className="text-xs text-fg-secondary wrap-anywhere">Sources: {note.sources.join("; ")}</p>}
        </li>)}</ol></details>}
      </li>)}
    </ol>
    <footer className="mt-5 grid gap-2 text-sm text-fg-secondary">
      <p>{content.edition.attribution} · {content.edition.license}</p>
      {witness&&<p>Original witness: {witness.attribution} <a className="text-md-primary underline" href={witness.sourceUrl} target="_blank" rel="noreferrer">Original source</a>{witness.license==="cc-by-sa-4.0"&&<> · <a className="text-md-primary underline" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a></>}</p>}
      <p><a href={content.edition.sourceUrl} rel="noreferrer" target="_blank" className="text-md-primary underline">Edition source and attribution</a></p>
      <Link href={back} className="text-md-primary underline">Back to the standard reader</Link>
    </footer>
  </main>;
}
