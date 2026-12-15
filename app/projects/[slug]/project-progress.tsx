import { ChevronDown, ChevronRight } from "lucide-react";
import Link from "next/link";
import { projectPassageHref } from "@/lib/project-passage";

type BookProgress = {
  id: number;
  slug: string;
  title: string;
  work: string;
  chapter: number;
  total: number;
  covered: number;
  translated: number;
};

export type ProjectProgressData = {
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

export function ProjectProgress({ progress, slug, startedAt }: {
  progress: ProjectProgressData | null;
  slug: string;
  startedAt: string;
}) {
  const date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" })
    .format(new Date(startedAt));
  const covered = progress?.books.reduce((sum, book) => sum + book.covered, 0) ?? 0;
  const translated = progress?.books.reduce((sum, book) => sum + book.translated, 0) ?? 0;
  const total = progress?.books.reduce((sum, book) => sum + book.total, 0) ?? 0;
  const works = Map.groupBy(progress?.books ?? [], (book) => book.work);

  return (
    <section aria-labelledby="project-progress" className="space-y-4">
      <h2 id="project-progress" className="text-xl font-medium">Project progress</h2>
      <dl className="grid grid-cols-2 gap-2 rounded-3xl bg-md-surface-container p-4 sm:grid-cols-3">
        {([
          ["Started", <time key="started" dateTime={startedAt}>{date}</time>],
          ["Verses covered", progress ? formatNumber.format(covered) : "Unavailable"],
          ["Commentary entries", progress ? formatNumber.format(progress.commentaries) : "Unavailable"],
          ["Unresolved replies", progress ? formatNumber.format(progress.unresolvedReplies) : "Unavailable"],
          ["Translation complete", progress && total > 0
            ? <span key="translation">{percentLabel(translated, total)} <span className="block text-sm font-normal text-fg-secondary">{formatNumber.format(translated)} / {formatNumber.format(total)} verses edited</span></span>
            : "Unavailable"],
        ] as const).map(([label, value]) => (
          <div key={label} className="px-2 py-1">
            <dt className="text-sm text-fg-secondary">{label}</dt>
            <dd className="mt-1 break-words text-lg font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {!progress ? (
        <p className="text-sm text-fg-secondary">Coverage and reply counts could not load. Refresh to try again.</p>
      ) : works.size === 0 ? (
        <p className="text-sm text-fg-secondary">Book coverage will appear once scripture is loaded.</p>
      ) : (
        <details className="group overflow-hidden rounded-3xl bg-md-surface-container">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 font-medium focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">
            Book coverage
            <ChevronDown aria-hidden="true" className="size-5 shrink-0 motion-safe:transition-transform group-open:rotate-180" />
          </summary>
          <div className="space-y-4 px-3 pb-4 sm:px-4">
            <p className="px-2 text-sm text-fg-secondary">An individual verse counts once, even if several entries cover it. Introductions don’t count toward commentary coverage. Translation completion counts only verses with a saved project translation edit, not the default text.</p>
            {Array.from(works, ([work, books]) => (
              <div key={work}>
                <h3 className="px-2 pb-1 text-sm font-medium text-fg-secondary">{workNames[work] ?? work}</h3>
                <ul className="space-y-0.5">
                  {books.map((book) => (
                    <li key={book.id}>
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
                        <span className="col-span-2 mt-0.5 text-right text-xs tabular-nums text-fg-secondary">{percentLabel(book.translated, book.total)} translation · {formatNumber.format(book.translated)} edited</span>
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
