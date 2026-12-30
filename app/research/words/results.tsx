import {publicWritingSignup} from "@/lib/public-writing-return";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { actionButtonClass } from "@/app/components/action-button";
import { StatusNotice } from "@/app/components/status-notice";
import { markWords, wordSearchHref, type WordQuery, type WordResults } from "@/lib/word-search";

const card = "min-w-0 rounded-2xl bg-md-surface-container";
const count = (n: number, one: string) => `${n.toLocaleString("en")} ${one}${n === 1 ? "" : "s"}`;
export function WordSearchResults({ query, results, names, signedIn=true }: { query: WordQuery; results: WordResults | null; names: Record<string, string>;signedIn?:boolean }) {
  if (!results) return <StatusNotice tone="error">Word search could not finish. Try again, or narrow it to one book.</StatusNotice>;
  const { summary, verses, next } = results, lang = query.language, dir = lang === "he" ? "rtl" : "ltr", script = lang === "he" ? "scripture-he" : "scripture-grc";
  if (!verses.length) return <p role="status" className={`${card} p-4 text-sm`}>{query.after ? "No more verses." : "No matching words. Try the root or exact spelling, or remove a filter."}</p>;
  const most = Math.max(1, ...(summary?.books.map(book => book.count) ?? []));
  const word = (text: string) => <bdi lang={lang} dir={dir} className={script}>{text}</bdi>;
  return <section aria-label="Results" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
    {summary && <>
      <p role="status" className="font-medium">{count(summary.words, "match").replace("matchs", "matches")} in {count(summary.verses, "verse")}</p>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        {summary.lemmas.length > 0 && <div className={`${card} p-4`}><h2 className="text-sm font-medium">Dictionary forms</h2><ul>{summary.lemmas.map(item => <li key={item.text} className="flex min-w-0 items-baseline justify-between gap-2"><span className="min-w-0 wrap-anywhere">{word(item.text)} {item.gloss && <span className="text-sm text-fg-secondary">{item.gloss}</span>}</span><span className="text-sm text-fg-secondary tabular-nums">{item.count.toLocaleString("en")}</span></li>)}</ul></div>}
        {summary.forms.length > 0 && <div className={`${card} p-4`}><h2 className="text-sm font-medium">Most common spellings</h2><ul>{summary.forms.map(item => <li key={item.text} className="flex min-w-0 items-baseline justify-between gap-2"><span className="min-w-0 wrap-anywhere">{word(item.text)}</span><span className="text-sm text-fg-secondary tabular-nums">{item.count.toLocaleString("en")}</span></li>)}</ul></div>}
      </div>
      {!query.book && summary.books.length > 1 && <details className={`group ${card} px-4`}>
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 font-medium focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">Matches by book<ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open:rotate-180" /></summary>
        <ul className="pb-3">{summary.books.map(book => <li key={book.slug}><Link href={wordSearchHref({ ...query, book: book.slug, after: 0 })} prefetch={false} aria-label={`${names[book.slug] ?? book.title}, ${count(book.count, "match").replace("matchs", "matches")}`} className="grid min-h-11 min-w-0 grid-cols-[minmax(0,8rem)_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-1 hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">
          <span className="text-sm wrap-anywhere">{names[book.slug] ?? book.title}</span><span aria-hidden="true" className="h-2 min-w-0"><span className="block h-full min-w-0.5 rounded-full bg-fg-secondary" style={{ width: `${book.count / most * 100}%` }} /></span><span className="text-sm text-fg-secondary tabular-nums">{book.count.toLocaleString("en")}</span>
        </Link></li>)}</ul>
      </details>}
    </>}
    <ul className={`${card} divide-y divide-border-subtle`}>{verses.map(verse => <li key={verse.id} className="grid min-w-0 gap-1 px-4 py-3">
      <Link href={`/read/${verse.slug}/${verse.chapter}/${encodeURIComponent(verse.verse)}`} prefetch={false} className="inline-flex min-h-11 w-fit items-center font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring">{names[verse.slug] ?? verse.title} {verse.chapter}:{verse.verse}</Link>
      <p lang={lang} dir={dir} className={`${script} min-w-0`}>{markWords(verse.original, verse.words).map((part, i) => part.found ? <mark key={i} className="rounded bg-highlight-selection font-semibold text-fg-primary underline underline-offset-4">{part.text}</mark> : part.text)}</p>
      {!signedIn&&/^[1-9]\d{0,2}$/.test(String(verse.verse))&&<Link href={publicWritingSignup(verse.slug,verse.chapter,Number(verse.verse))} prefetch={false} className="inline-flex min-h-11 w-fit items-center text-xs font-medium text-fg-secondary underline underline-offset-4 focus-visible:outline-2" aria-label={`Start a free note on ${names[verse.slug]??verse.title} ${verse.chapter}:${verse.verse}`}>Start a free note</Link>}
    </li>)}</ul>
    {(next || query.after > 0) && <nav aria-label="Result pages" className="flex flex-wrap gap-2">{query.after > 0 && <Link className={actionButtonClass("quiet")} href={wordSearchHref({ ...query, after: 0 })}>First page</Link>}{next && <Link className={actionButtonClass("tonal")} href={wordSearchHref({ ...query, after: next })}>Next verses</Link>}</nav>}
  </section>;
}
