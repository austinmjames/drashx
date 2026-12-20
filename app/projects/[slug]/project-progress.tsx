"use client";

import { ChevronDown, ChevronRight, CircleHelp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { estimateWordsPerPage, originalProgressTotals } from "@/lib/project-page-estimate";
import { projectPassageHref } from "@/lib/project-passage";
import { accountControlClass } from "@/app/components/account-fields";

type BookProgress = {
  id: number;
  slug: string;
  title: string;
  work: string;
  chapter: number | null;
  total: number;
  covered: number;
  translated: number;
  hasArticles?: boolean;
  worked?: number;
};

export type ProjectProgressData = {
  articleCount?: number;
  originalWordCount?: number;
  commentaries: number;
  unresolvedReplies: number;
  books: BookProgress[];
};

const formatNumber = new Intl.NumberFormat("en-US");
const workNames: Record<string, string> = {
  tanakh: "Hebrew Bible",
  nt: "New Testament",
};

function percentLabel(covered: number, total: number) {
  if (covered === 0) return "0%";
  if (covered === total) return "100%";
  const tenths = Math.floor((covered / total) * 1000);
  return tenths === 0 ? "<0.1%" : `${tenths / 10}%`;
}

const workedVerses = (book: BookProgress) => book.worked ?? Math.max(book.covered, book.translated);
const progressRatio = (book: BookProgress) => book.total > 0 ? workedVerses(book) / book.total : 0;

export function ProjectProgress({ progress, slug, startedAt }: {
  progress: ProjectProgressData | null;
  slug: string;
  startedAt: string;
}) {
  const date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" })
    .format(new Date(startedAt));
  const covered = progress?.books.reduce((sum, book) => sum + book.covered, 0) ?? 0;
  const {articles, pages} = originalProgressTotals(progress);
  const [sortOrder, setSortOrder] = useState<"canon" | "progress">("canon");
  const activeBooks = progress?.books.filter(book => book.translated > 0 || book.covered > 0 || book.hasArticles) ?? [];
  const works = new Map<string, BookProgress[]>();
  for (const book of activeBooks) {
    const current = works.get(book.work);
    if (current) current.push(book);
    else works.set(book.work, [book]);
  }
  // The service returns canon order. Stable sorting preserves it for equal progress.
  const groups = sortOrder === "canon"
    ? Array.from(works, ([work, books]) => ({key:work, label:workNames[work] ?? work, books}))
    : [{key:"ranked", label:null, books:activeBooks.slice().sort((a,b) => progressRatio(b) - progressRatio(a))}];

  return (
    <section aria-labelledby="project-progress" className="space-y-4">
      <h2 id="project-progress" className="text-xl font-medium">Project progress</h2>
      <dl className="grid grid-cols-2 gap-2 rounded-3xl bg-md-surface-container p-4 sm:grid-cols-3">
        {([
          ["Started", <time key="started" dateTime={startedAt}>{date}</time>],
          ["Verses covered", progress ? formatNumber.format(covered) : "Unavailable"],
          ["Commentary entries", progress ? formatNumber.format(progress.commentaries) : "Unavailable"],
          ["Unresolved replies", progress ? formatNumber.format(progress.unresolvedReplies) : "Unavailable"],
          ["Articles", articles === null ? "Unavailable" : formatNumber.format(articles)],
        ] as const).map(([label, value]) => (
          <div key={label} className="px-2 py-1">
            <dt className="text-sm text-fg-secondary">{label}</dt>
            <dd className="mt-1 break-words text-lg font-medium tabular-nums">{value}</dd>
          </div>
        ))}
        <div className="px-2 py-1">
          <dt className="text-sm text-fg-secondary">Estimated pages</dt>
          <dd className="mt-1 break-words text-lg font-medium tabular-nums">
            {pages === null ? "Unavailable" : pages === 0 ? "0" : `~${formatNumber.format(pages)}`}
          </dd>
          {pages !== null && (
            <dd className="mt-1">
              <details>
                <summary className="flex min-h-11 w-fit min-w-11 cursor-pointer list-none items-center justify-center rounded-full outline-focus-ring focus-visible:outline-2 [&::-webkit-details-marker]:hidden">
                  <CircleHelp aria-hidden="true" className="size-5" />
                  <span className="sr-only">How estimated pages are calculated</span>
                </summary>
                <p className="text-sm text-fg-secondary">
                  A 6 × 10-inch book at about {estimateWordsPerPage} words per page, rounded up. Counts article
                  and commentary text and edited verse translations. Excludes untouched verses, replies and
                  other print matter. Formatting can change the final length.
                </p>
              </details>
            </dd>
          )}
        </div>
      </dl>
      {!progress ? (
        <p className="text-sm text-fg-secondary">Coverage and reply counts could not load. Refresh to try again.</p>
      ) : (
        <details className="group overflow-hidden rounded-3xl bg-md-surface-container">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 font-medium focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">
            Book coverage
            <ChevronDown aria-hidden="true" className="size-5 shrink-0 motion-safe:transition-transform group-open:rotate-180" />
          </summary>
          <div className="space-y-4 px-3 pb-4 sm:px-4">
            {activeBooks.length > 0 ? (
              <>
                <label className="grid grid-cols-[auto_minmax(0,11rem)] items-center justify-start gap-2 px-2 text-sm font-medium">
                  Sort by
                  <select className={accountControlClass} value={sortOrder}
                    aria-describedby="book-coverage-sort-help"
                    onChange={event => setSortOrder(event.target.value === "progress" ? "progress" : "canon")}>
                    <option value="canon">Canon order</option>
                    <option value="progress">Progress</option>
                  </select>
                </label>
                <p id="book-coverage-sort-help" className="px-2 text-sm text-fg-secondary">
                  {sortOrder === "canon"
                    ? "Only books with a saved translation edit, an article, or commentary are shown."
                    : "Ranked by the share of verses with a translation edit or commentary. Each verse counts once. Article-only books come last."}
                </p>
              </>
            ) : (
              <p className="px-2 text-sm text-fg-secondary">Add a translation edit, an article tied to a book, or commentary to see that book here.</p>
            )}
            {activeBooks.length > 0 && groups.map(({key,label,books}) => (
              <div key={key}>
                {label && <h3 className="px-2 pb-1 text-sm font-medium text-fg-secondary">{label}</h3>}
                <ul className="space-y-0.5">
                  {books.map((book) => !book.total || book.chapter === null ? (
                    <li key={book.id} data-book-slug={book.slug} className="grid min-h-12 items-center rounded-2xl px-2 py-2 text-sm">
                      <span className="break-words font-medium">{book.title}</span>
                      <span className="text-xs text-fg-secondary">Articles added · No verses loaded</span>
                    </li>
                  ) : (
                    <li key={book.id} data-book-slug={book.slug}>
                      <Link
                        href={projectPassageHref(slug, book.slug, book.chapter)}
                        className="grid min-h-12 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 rounded-2xl px-2 py-2 text-sm hover:bg-md-surface-high focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring"
                      >
                        <span className="break-words font-medium">{book.title}</span>
                        <span className="text-right tabular-nums text-fg-secondary">{formatNumber.format(book.covered)} / {formatNumber.format(book.total)} verses</span>
                        <ChevronRight aria-hidden="true" className="col-start-3 row-span-2 row-start-1 size-4 text-fg-secondary" />
                        <span aria-hidden="true" className="col-start-1 mt-1 h-1 overflow-hidden rounded-full bg-md-secondary-container">
                          <span className="block h-full rounded-full bg-md-primary" style={{ width: `${(book.covered / book.total) * 100}%` }} />
                        </span>
                        <span className="col-start-2 text-right text-xs tabular-nums text-fg-secondary">{percentLabel(book.covered, book.total)} commentary</span>
                        {sortOrder === "progress" && <span className="col-span-2 mt-0.5 text-right text-xs font-medium tabular-nums text-fg-secondary">
                          {percentLabel(workedVerses(book), book.total)} overall verse progress
                        </span>}
                        <span className="col-span-2 mt-0.5 text-right text-xs tabular-nums text-fg-secondary">{percentLabel(book.translated, book.total)} translation · {formatNumber.format(book.translated)} edited{book.hasArticles ? " · Articles added" : ""}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
