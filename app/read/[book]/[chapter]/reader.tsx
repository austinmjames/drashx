"use client";

import { AlertTriangle, ArrowLeft, BookOpen, ChevronDown, LibraryBig, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { LibraryToggle } from "@/app/components/library-toggle";
import { ReaderOptions } from "@/app/components/reader-options";
import { useOverlayScroll } from "@/app/components/use-overlay-scroll";
import { Skeleton } from "@/app/components/skeleton";
import { useReaderPrefs } from "@/app/components/use-reader-prefs";
import { OriginalWords, WordStudy } from "@/app/components/word-study";
import type { PickerDivision, ReaderChapter, VerseHighlight } from "@/lib/reader-types";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const toolbarButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border-control bg-surface px-3 text-sm font-medium text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

export function Reader({
  initial,
  divisions,
  highlight,
  inLibrary = true,
  signedIn = false,
}: {
  initial: ReaderChapter;
  divisions: PickerDivision[];
  highlight: VerseHighlight | null;
  inLibrary?: boolean;
  signedIn?: boolean;
}) {
  const router = useRouter();
  const prefs = useReaderPrefs();
  const [chapters, setChapters] = useState<ReaderChapter[]>([initial]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerBook, setPickerBook] = useState(initial.osis);
  const [visible, setVisible] = useState({
    slug: initial.slug,
    chapter: initial.chapter,
    title: initial.title,
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<"prev" | "next" | null>(null);
  const [activeHighlight, setActiveHighlight] = useState(highlight);
  const notice = initial.notice;
  const topRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const prevSkeletonRef = useRef<HTMLDivElement>(null);
  const chaptersRef = useRef(chapters);
  const loading = useRef({ prev: false, next: false });
  const scrollAdjust = useRef<number | null>(null);
  const seenPrevSkeleton = useRef(0);
  const lastScroll = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const pickerRef = useRef<HTMLDialogElement>(null);
  const pickerId = useId();
  const pickerTitle = useId();
  useOverlayScroll(pickerRef, pickerOpen);

  function openPicker() {
    const dialog = pickerRef.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    setPickerOpen(true);
  }

  function closePicker() {
    pickerRef.current?.close();
    setPickerOpen(false);
  }

  useEffect(() => {
    chaptersRef.current = chapters;
  }, [chapters]);

  useEffect(() => {
    if (!activeHighlight) return;
    const verse = initial.verses.find((item) => item.number === activeHighlight.start);
    document.getElementById(verse?.osisId ?? "")?.scrollIntoView({ block: "start" });
  }, [activeHighlight, initial.verses]);

  useIsoLayoutEffect(() => {
    if (scrollAdjust.current == null) return;
    const delta = document.documentElement.scrollHeight - scrollAdjust.current;
    scrollAdjust.current = null;
    if (delta !== 0) window.scrollTo(0, window.scrollY + delta);
  }, [chapters, pending]);

  useIsoLayoutEffect(() => {
    const height = prevSkeletonRef.current?.offsetHeight ?? 0;
    const previous = seenPrevSkeleton.current;
    seenPrevSkeleton.current = height;
    if (height > previous) window.scrollBy(0, height - previous);
  }, [pending]);

  async function load(direction: "prev" | "next") {
    if (loading.current[direction]) return;
    const list = chaptersRef.current;
    const edge = direction === "next" ? list[list.length - 1] : list[0];
    const target = direction === "next" ? edge?.next : edge?.prev;
    if (!edge || !target) return;
    if (list.some((item) => item.slug === target.slug && item.chapter === target.chapter)) return;
    loading.current[direction] = true;
    setPending(direction);
    setError(null);
    try {
      const response = await fetch(`/api/read/${target.slug}/${target.chapter}`);
      if (!response.ok) throw new Error("Could not load that chapter.");
      const chapter = (await response.json()) as ReaderChapter;
      if (direction === "prev") scrollAdjust.current = document.documentElement.scrollHeight;
      setChapters((current) => {
        if (current.some((item) => item.slug === chapter.slug && item.chapter === chapter.chapter)) {
          return current;
        }
        return direction === "next" ? [...current, chapter] : [chapter, ...current];
      });
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Could not load that chapter.");
    } finally {
      loading.current[direction] = false;
      setPending((current) => (current === direction ? null : current));
    }
  }

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onScroll = () => {
      if (!root.isConnected || root.closest("[hidden]") || root.getClientRects().length === 0) return;
      const nodes = root.querySelectorAll<HTMLElement>("[data-reader-chapter]");
      const ownsLocation = [...nodes].some(
        (node) => window.location.pathname === `/read/${node.dataset.slug}/${node.dataset.chapter}`,
      );
      if (!ownsLocation) return;

      const y = window.scrollY;
      const goingUp = y < lastScroll.current - 8;
      lastScroll.current = y;
      const top = topRef.current?.getBoundingClientRect().top ?? -1;
      if (goingUp && top > -40 && top < 240) void load("prev");

      let current = nodes[0];
      for (const node of nodes) {
        if (node.getBoundingClientRect().top < 160) current = node;
      }
      if (!current) return;
      const slug = current.dataset.slug;
      const chapter = current.dataset.chapter;
      const title = current.dataset.title;
      if (!slug || !chapter || !title) return;
      const path = `/read/${slug}/${chapter}`;
      if (window.location.pathname !== path) window.history.replaceState(window.history.state, "", path);
      setVisible((item) =>
        item.slug === slug && item.chapter === Number(chapter) ? item : { slug, chapter: Number(chapter), title },
      );
      if (slug !== initial.slug || Number(chapter) !== initial.chapter) setActiveHighlight(null);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [initial.chapter, initial.slug]);

  useEffect(() => {
    const nodeBottom = bottomRef.current;
    if (!nodeBottom) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          if (entry.target === nodeBottom) void load("next");
        }
      },
      { rootMargin: "480px 0px" },
    );
    observer.observe(nodeBottom);
    return () => observer.disconnect();
  }, []);

  const current = visible;
  const picked = divisions.flatMap((division) => division.books).find((book) => book.osis === pickerBook);
  const sideBySide = prefs.layout === "side" && prefs.show === "both";
  const shell = sideBySide ? "lg:max-w-[1120px]" : "md:max-w-[720px]";

  return (
    <WordStudy>
      <div ref={rootRef} className={`mx-auto flex w-full flex-1 flex-col px-4 pb-16 md:px-6 ${shell}`}>
        <p className="sr-only" aria-live="polite">
          {pending ? "Loading the chapter." : ""}
        </p>
        <div className="sticky top-[var(--site-header-height,7.5625rem)] z-20 -mx-4 mb-6 bg-canvas px-4 py-2 supports-backdrop-filter:bg-canvas/90 supports-backdrop-filter:backdrop-blur-md md:top-[var(--site-header-height,4.3125rem)] md:-mx-6 md:px-6 [@media(prefers-reduced-transparency:reduce)]:bg-canvas [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none">
          <div className="flex min-w-0 items-center gap-2 rounded-[1.5rem] border border-border-strong bg-surface-elevated p-1.5">
            <button
              type="button"
              className={`${toolbarButton} min-w-0 max-w-full`}
              aria-haspopup="dialog"
              aria-controls={pickerId}
              aria-expanded={pickerOpen}
              onClick={openPicker}
            >
              <BookOpen aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.65} />
              <span className="truncate">{current.title} {current.chapter}</span>
              <ChevronDown aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.65} />
            </button>
            <div className="ms-auto shrink-0">
              <ReaderOptions />
            </div>
          </div>
        </div>
        <dialog
          ref={pickerRef}
          id={pickerId}
          aria-labelledby={pickerTitle}
          onClose={() => setPickerOpen(false)}
          onClick={(event) => { if (event.target === event.currentTarget) closePicker(); }}
          className="dx-scroll fixed inset-x-0 top-auto bottom-0 m-0 max-h-[85dvh] w-full max-w-full overflow-auto overscroll-contain rounded-t-[1.75rem] border border-border-strong bg-surface p-0 text-fg-primary shadow-xl backdrop:bg-inverted/40 md:inset-0 md:m-auto md:h-fit md:max-h-[75dvh] md:max-w-lg md:rounded-[1.75rem]"
        >
          <div className="grid gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5">
            <div aria-hidden="true" className="mx-auto h-1 w-8 rounded-full bg-fg-secondary md:hidden" />
            <header className="flex items-center justify-between gap-3">
              <h2 id={pickerTitle} className="font-display text-xl font-semibold">{picked ? picked.title : "Choose a book"}</h2>
              <button type="button" className={`${toolbarButton} min-w-11 px-0`} aria-label="Close chapter picker" onClick={closePicker}>
                <X aria-hidden="true" className="size-4" strokeWidth={1.65} />
              </button>
            </header>
            {picked ? (
              <div className="grid gap-3">
                <button type="button" className={`${toolbarButton} w-fit`} onClick={() => setPickerBook("")}>
                  <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={1.65} /> All books
                </button>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(44px,1fr))] gap-2 rounded-2xl bg-surface-elevated p-2" aria-label="Chapters">
                  {Array.from({ length: picked.chapters }, (_, index) => index + 1).map((number) => (
                    <button
                      key={number}
                      type="button"
                      aria-label={`Chapter ${number}`}
                      aria-current={picked.slug === current.slug && number === current.chapter ? "page" : undefined}
                      className="min-h-11 rounded-xl border border-border-control bg-surface text-sm font-medium aria-[current=page]:bg-inverted aria-[current=page]:text-fg-inverted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                      onClick={() => {
                        closePicker();
                        router.push(`/read/${picked.slug}/${number}`);
                      }}
                    >
                      {number}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid gap-4">
                {divisions.length === 0 && <p className="text-sm leading-6 text-fg-secondary">No loaded books are in your library yet.</p>}
                {divisions.map((division) => (
                  <section key={division.id} className="grid gap-2 rounded-2xl bg-surface-elevated p-3">
                    <h3 className="text-sm font-semibold text-fg-secondary-elevated">{division.title}</h3>
                    <div className="grid grid-cols-2 gap-2">
                      {division.books.map((book) => (
                        <button key={book.osis} type="button" className={`${toolbarButton} min-w-0 justify-start wrap-anywhere text-left`} onClick={() => setPickerBook(book.osis)}>
                          {book.title}
                        </button>
                      ))}
                    </div>
                  </section>
                ))}
                <Link href="/browse" className={`${toolbarButton} w-fit`}>
                  <LibraryBig aria-hidden="true" className="size-4" strokeWidth={1.65} /> Browse the library
                </Link>
              </div>
            )}
          </div>
        </dialog>

        {notice ? <p className="mb-6 text-sm text-fg-secondary">{notice}</p> : null}
        {inLibrary ? null : (
          <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-fg-secondary">Not in your library</p>
            <LibraryToggle
              target="book"
              slug={initial.slug}
              included={false}
              signedIn={signedIn}
              returnPath={`/read/${initial.slug}/${initial.chapter}`}
            />
          </div>
        )}
        {pending === "prev" ? (
          <div ref={prevSkeletonRef}>
            <BatchSkeleton />
          </div>
        ) : null}
        <div ref={topRef} className="h-px" aria-hidden />
        {chapters.map((chapter) => (
          <section
            key={`${chapter.slug}-${chapter.chapter}`}
            data-reader-chapter
            data-slug={chapter.slug}
            data-chapter={chapter.chapter}
            data-title={chapter.title}
            className="mb-10"
          >
            <header className="mb-4 scroll-mt-[calc(var(--site-header-height,7.5625rem)+5rem)] md:scroll-mt-[calc(var(--site-header-height,4.3125rem)+5rem)]">
              <p className="text-xs font-semibold tracking-[0.12em] uppercase text-fg-secondary">{chapter.workTitle}</p>
              <h2 className="font-display text-3xl leading-tight font-semibold tracking-tight">
                {chapter.title} {chapter.chapter}
              </h2>
            </header>
            <div className="flex flex-col">
              {chapter.verses.map((verse) => {
                const marked =
                  activeHighlight != null &&
                  chapter.slug === initial.slug &&
                  chapter.chapter === initial.chapter &&
                  verse.number >= activeHighlight.start &&
                  verse.number <= activeHighlight.end;
                const showOriginal = prefs.show !== "translation";
                const showEnglish = prefs.show !== "original";
                const scriptClass = chapter.direction === "rtl" ? "scripture-he text-right" : "scripture-grc";
                return (
                  <article
                    key={verse.osisId}
                    id={verse.osisId}
                    className={`scroll-mt-[calc(var(--site-header-height,7.5625rem)+5rem)] md:scroll-mt-[calc(var(--site-header-height,4.3125rem)+5rem)] border-b border-border-subtle py-4 ${marked ? "border-l-2 border-l-highlight-active-verse bg-highlight-selection" : ""}`}
                  >
                    {verse.parashah ? (
                      <p className="mb-2 text-xs tracking-wide text-fg-secondary">Parashah · {verse.parashah}</p>
                    ) : null}
                    <div className="flex gap-3">
                      <a
                        href={`#${verse.osisId}`}
                        className="inline-flex min-h-11 w-11 shrink-0 items-start pt-1 font-mono text-[11px] leading-[1.2] text-fg-secondary"
                      >
                        {verse.number}
                      </a>
                      <div
                        className={`min-w-0 flex-1 ${sideBySide ? "flex flex-col gap-3 md:grid md:grid-cols-2 md:gap-6" : "flex flex-col gap-3"}`}
                      >
                        {showOriginal ? (
                          verse.omittedInBase ? (
                            <p className="text-sm text-fg-secondary">Not in the base critical edition.</p>
                          ) : (
                            <OriginalWords
                              osisId={verse.osisId}
                              original={verse.original}
                              dir={chapter.direction}
                              lang={chapter.direction === "rtl" ? "he" : "grc"}
                              className={scriptClass}
                            />
                          )
                        ) : null}
                        {showEnglish ? <p className="scripture-en">{verse.translation}</p> : null}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
        {pending === "next" ? <BatchSkeleton /> : null}
        <div ref={bottomRef} className="h-px" aria-hidden />
        {error ? (
          <p className="mt-4 flex items-center gap-2 text-sm text-fg-primary" role="alert">
            <AlertTriangle className="size-4 shrink-0 text-status-error" strokeWidth={1.5} aria-hidden />
            {error}
          </p>
        ) : null}
        <footer className="mt-10 flex flex-col gap-2 text-[13px] leading-[1.5] text-fg-secondary">
          <p>
            Hebrew: Open Scriptures Hebrew Bible, CC BY 4.0. English for the Tanakh: JPS 1917, public domain.
          </p>
          <p>
            Greek: SBL Greek New Testament, CC BY 4.0, copyright 2010 Society of Biblical Literature and Logos Bible
            Software. English for the New Testament: World English Bible, public domain.
          </p>
          <p>
            Word study: Open Scriptures Hebrew morphology (CC BY 4.0) with the Strong Hebrew lexicon (public domain).
            MorphGNT (CC BY-SA 3.0) with the Dodson Greek lexicon (public domain).
          </p>
        </footer>
      </div>
    </WordStudy>
  );
}

function BatchSkeleton() {
  return (
    <div aria-hidden className="mb-8 flex flex-col gap-3">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-6 w-5/6" />
    </div>
  );
}
