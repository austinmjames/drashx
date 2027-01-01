"use client";

import { ButtonProgress } from "@/app/components/button-progress";
import Link from "next/link";
import { BookOpen, Info, Languages, ListTree } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { SelectMenu } from "@/app/components/select-menu";
import { Skeleton } from "@/app/components/skeleton";
import { StatusNotice } from "@/app/components/status-notice";
import { projectVerseLabel, type VerseNumbering } from "@/lib/verse-numbering";
import { readerBookName, type ReaderNaming } from "@/lib/reader-names";
import { bookRef } from "@/lib/library";
import { chapterDestination } from "@/lib/reader-navigation";
import type { WordReferenceBook, WordReferencePage } from "@/lib/word-references";

type Tab = "info" | "references";
const tabs: Tab[] = ["info", "references"];
const compactControl = "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 px-2.5 text-xs font-medium text-fg-secondary hover:bg-md-surface-high hover:text-fg-primary focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-focus-ring";
const primaryTabClass = `${compactControl} rounded-t-lg border-b-2 border-transparent aria-selected:border-fg-primary aria-selected:text-fg-primary`;
const languageButtonClass = `${compactControl} rounded-lg aria-pressed:bg-md-secondary-container aria-pressed:text-md-on-secondary-container`;
const tabLabels = { info: { label: "Info", Icon: Info }, references: { label: "References", Icon: ListTree } };
const languages = [
  { value: "translation", label: "English", Icon: BookOpen },
  { value: "original", label: "Original", Icon: Languages },
] as const;

export function WordStudyTabs({ info, osis, position, project, naming, numbering, onFollow, focus = false }: {
  info: ReactNode;
  osis: string;
  position: number;
  project?: string;
  naming?: ReaderNaming;
  numbering?: VerseNumbering;
  onFollow: () => void;
  focus?: boolean;
}) {
  const id = useId();
  const [active, setActive] = useState<Tab>("info");
  const [showRefs, setShowRefs] = useState(false);
  const controls = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({});
  useEffect(() => {
    if (focus) controls.current.info?.focus({ preventScroll: true });
  }, [focus]);

  function choose(tab: Tab) {
    setActive(tab);
    if (tab === "references") setShowRefs(true);
  }

  return (
    <div className="min-w-0">
      <div role="tablist" aria-label="Word study" className="sticky top-0 z-10 flex flex-wrap items-center gap-x-1 border-b border-border-subtle bg-md-dialog">
        {tabs.map((tab, index) => {
          const { label, Icon } = tabLabels[tab];
          return <button key={tab} type="button" ref={node => { controls.current[tab] = node; }}
            id={`${id}-${tab}-tab`} role="tab" tabIndex={active === tab ? 0 : -1}
            aria-selected={active === tab} aria-controls={`${id}-${tab}-panel`} className={primaryTabClass}
            onClick={() => choose(tab)}
            onKeyDown={event => {
              const target = event.key === "Home" ? tabs[0] : event.key === "End" ? tabs[1]
                : event.key === "ArrowLeft" || event.key === "ArrowRight" ? tabs[1 - index] : undefined;
              if (!target) return;
              event.preventDefault();
              choose(target);
              controls.current[target]?.focus({ preventScroll: true });
            }}>
            <Icon aria-hidden="true" className="size-4 shrink-0" /> {label}
          </button>;
        })}
      </div>
      <div id={`${id}-info-panel`} role="tabpanel" aria-labelledby={`${id}-info-tab`} tabIndex={active === "info" ? 0 : -1} hidden={active !== "info"}>{info}</div>
      <div id={`${id}-references-panel`} role="tabpanel" aria-labelledby={`${id}-references-tab`} hidden={active !== "references"}>
        {showRefs && <WordReferences osis={osis} position={position} project={project} naming={naming} numbering={numbering} onFollow={onFollow} />}
      </div>
    </div>
  );
}

async function requestPage(osis: string, position: number, after: number, book: string, signal: AbortSignal) {
  const response = await fetch(`/api/read/tokens/${encodeURIComponent(osis)}/references?position=${position}&after=${after}${book ? `&book=${book}` : ""}`, { signal });
  if (!response.ok) throw new Error("Could not load indexed references.");
  return response.json() as Promise<WordReferencePage>;
}

function WordReferences({ osis, position, project, naming = "neutral", numbering = "hebrew", onFollow }: { osis: string; position: number; project?: string; naming?: ReaderNaming; numbering?: VerseNumbering; onFollow: () => void }) {
  const [page, setPage] = useState<WordReferencePage | null>(null);
  const [language, setLanguage] = useState<"translation" | "original">("translation");
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [books, setBooks] = useState<WordReferenceBook[]>([]);
  const [book, setBook] = useState("");
  // The next page belongs to the word and book that asked for it. Changing either drops the answer.
  const nextPage = useRef<AbortController | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    requestPage(osis, position, 0, book, abort.signal)
      .then(result => { if (abort.signal.aborted) return; setPage(result); if (result.books) setBooks(result.books); })
      .catch(() => { if (!abort.signal.aborted) setFailed(true); })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => { abort.abort(); nextPage.current?.abort(); };
  }, [osis, position, attempt, book]);

  async function more() {
    if (!page?.next || loading) return;
    const abort = nextPage.current = new AbortController();
    setLoading(true);
    setFailed(false);
    try {
      const result = await requestPage(osis, position, page.next, book, abort.signal);
      if (!abort.signal.aborted) setPage({ ...result, matches: [...page.matches, ...result.matches] });
    } catch { if (!abort.signal.aborted) setFailed(true); }
    finally { if (!abort.signal.aborted) setLoading(false); }
  }

  function showBook(next: string) {
    if (next === book) return;
    setBook(next);
    setPage(null);
    setFailed(false);
    setLoading(true);
  }

  const total = books.reduce((sum, item) => sum + item.times, 0);
  const times = (count: number) => count === 1 ? "once" : `${count.toLocaleString("en")} times`;
  const nameOf = (item: WordReferenceBook) => readerBookName(naming, item.book, item.title);

  return (
    <div className="grid min-w-0 gap-2 pt-2 text-sm" aria-busy={loading}>
      <p className="text-xs leading-relaxed text-fg-secondary">Matches from the Bible text indexed so far.</p>
      {books.length === 1 && <p className="text-xs leading-relaxed text-fg-secondary">{nameOf(books[0])}, {times(total)}</p>}
      {books.length > 1 && <SelectMenu quiet oneLine label="Book" value={book} onChange={showBook}
        options={[{ value: "", label: `All books (${total.toLocaleString("en")})` }, ...books.map(item => ({ value: item.book, label: `${nameOf(item)} (${item.times.toLocaleString("en")})` }))]} />}
      {page?.indexed && page.matches.length > 0 && (
        <>
          <div role="group" aria-label="Reference text" className="flex flex-wrap items-center justify-start gap-x-1">
            {languages.map(({ value, label, Icon }) => (
              <button key={value} type="button" aria-pressed={language === value} className={languageButtonClass} onClick={() => setLanguage(value)}>
                <Icon aria-hidden="true" className="size-4 shrink-0" /> {label}
              </button>
            ))}
          </div>
          <ul className="divide-y divide-border-subtle">
            {page.matches.map(match => (
              <li key={match.osisId} className="grid gap-0.5 py-2">
                <Link href={chapterDestination(project, match.book, match.chapter, match.verse)} onClick={onFollow}
                  className="inline-flex min-h-11 w-fit items-center rounded-lg px-1 font-semibold text-fg-primary hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring"
                  aria-current={match.osisId === osis ? "location" : undefined}>{readerBookName(naming,match.book,match.title)} {projectVerseLabel(numbering,bookRef(match.book)?.osis ?? "",{chapter:match.chapter,verse:match.verse})}</Link>
                {language === "original" ? (
                  <p lang={match.lang} dir={match.lang === "he" ? "rtl" : "ltr"} className={`wrap-anywhere px-1 ${match.lang === "he" ? "scripture-he text-right" : "scripture-grc"}`}>{match.original || "Original text unavailable."}</p>
                ) : (
                  <p className="wrap-anywhere px-1 leading-relaxed" title={match.translationTitle}>{match.translation || "Public translation unavailable."}</p>
                )}
              </li>
            ))}
          </ul>
          <p className="sr-only" role="status">{page.matches.length} references loaded.</p>

        </>
      )}
      {page?.next != null && !failed && <button type="button" disabled={loading} aria-busy={loading || undefined} onClick={more}
            className="min-h-11 w-fit rounded-full px-3 font-semibold text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring">
            <ButtonProgress pending={loading}>Load more references</ButtonProgress>
          </button>}
      {loading && !page ? <div role="status" aria-label="Loading references" className="grid gap-2">{[0,1,2].map(row=><Skeleton key={row} className="h-11 w-full"/>)}</div> : null}
      {failed ? <StatusNotice tone="error" retrying={loading} retry={() => {
        if (page?.next != null) { void more(); return; }
        setFailed(false);
        setLoading(true);
        setAttempt(previous => previous + 1);
      }}>{page ? "More references could not be loaded." : "References could not be loaded."}</StatusNotice> : null}
      {page && !page.indexed ? <p className="text-fg-secondary">This word has no indexed references yet.</p> : null}
      {page?.indexed && page.matches.length === 0 && !page.next ? <p className="text-fg-secondary">No matches in the indexed text.</p> : null}
    </div>
  );
}
