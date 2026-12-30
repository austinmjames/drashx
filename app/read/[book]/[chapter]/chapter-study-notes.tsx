import Link from "next/link";
import { ChevronDown, SquarePen } from "lucide-react";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { PublicVerseLink } from "@/app/components/public-verse-link";
import type { ChapterStudy } from "@/data/chapter-studies";
import type { ResearchLink } from "@/lib/indexable-research";
import type { RelatedVerse } from "@/lib/chapter-study";
import { projectCreationHref } from "@/lib/project-passage";
import { readerBookName, type ReaderNaming } from "@/lib/reader-names";

/** One quiet row at the end of the chapter that was opened. Everything inside is in the page before it is opened. */
export function ChapterStudyNotes({ book, chapter, heading, naming, signedIn, study, related, curated, research }: { book: string; chapter: number; heading: string; naming: ReaderNaming; signedIn: boolean; study?: ChapterStudy; related: RelatedVerse[]; curated: boolean; research: ResearchLink[] }) {
  const source = "underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring";
  const create = projectCreationHref({ book, chapter });
  return <details data-chapter-study className="group mt-6 rounded-2xl bg-md-surface-container">
    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 py-2 font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">
      <h2 className="min-w-0 wrap-anywhere text-sm font-medium">{study ? `About ${heading}` : !related.length ? "Related topics" : research.length ? "Related verses and topics" : "Related verses"}</h2>
      <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-fg-secondary group-open:rotate-180" />
    </summary>
    <div className="grid min-w-0 gap-5 px-4 pt-2 pb-4">
      {study && <>
        <div className="grid max-w-prose gap-3 leading-7">{study.context.map(text => <p key={text}>{text}</p>)}</div>
        <section className="grid gap-2"><h3 className="font-semibold">Questions to think about</h3>
          <ul className="grid max-w-prose list-disc gap-2 ps-5 leading-7">{study.questions.map(text => <li key={text}>{text}</li>)}</ul></section>
      </>}
      {related.length > 0 && <nav aria-label={`Verses related to ${heading}`} className="grid gap-1">
        {(study || research.length > 0) && <h3 className="font-semibold">Related verses</h3>}
        <div className="flex flex-wrap gap-x-4">{related.map(item => <PublicVerseLink key={`${item.slug}/${item.chapter}/${item.verse}`} slug={item.slug} chapter={item.chapter} verse={item.verse} className="inline-flex min-h-11 items-center underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring">{readerBookName(naming, item.slug, item.title)} {item.chapter}:{item.verse}</PublicVerseLink>)}</div>
        {!curated && <p className="text-xs text-fg-secondary">Readers’ cross-references from <a href="https://www.openbible.info/labs/cross-references/" target="_blank" rel="noreferrer" className={`${source} inline-flex min-h-11 items-center`}>OpenBible.info</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer" className={`${source} inline-flex min-h-11 items-center`}>CC BY</a>)</p>}
      </nav>}
      {research.length > 0 && <nav aria-label={`Topics, people and places in ${heading}`} className="grid gap-1">
        {(study || related.length > 0) && <h3 className="font-semibold">Topics, people and places</h3>}
        <div className="flex flex-wrap gap-x-4">{research.map(item => <Link key={item.href} href={item.href} prefetch={false} className={`${source} inline-flex min-h-11 items-center`}>{item.name}</Link>)}</div>
      </nav>}
      {study?.sources && <section className="grid gap-1"><h3 className="text-sm font-semibold">Sources</h3>
        <ul className="grid text-sm text-fg-secondary">{study.sources.map(item => <li key={item.label} className="wrap-anywhere">{!item.href ? <span className="inline-flex min-h-11 items-center">{item.label}</span>
          : <a href={item.href} {...(item.href.startsWith("/") ? {} : { target: "_blank", rel: "noreferrer" })} className={`${source} inline-flex min-h-11 items-center`}>{item.label}</a>}</li>)}</ul></section>}
      {study && <Link href={signedIn ? create : `/register?next=${encodeURIComponent(create)}`} prefetch={false} className={`${accountSecondaryButtonClass} w-fit`}><SquarePen aria-hidden="true" className="size-4" />Turn your notes into a book</Link>}
    </div>
  </details>;
}
