"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { OriginalWords, WordStudy } from "@/app/components/word-study";
import type { PickerDivision, ReaderChapter, VerseHighlight } from "@/lib/reader-types";

type LayoutMode = "both" | "original" | "translation";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function readLayout(): LayoutMode {
  const stored = window.localStorage.getItem("drashx-reader-layout");
  if (stored === "original" || stored === "translation" || stored === "both") return stored;
  return "both";
}

function subscribeLayout(onChange: () => void) {
  window.addEventListener("drashx-layout", onChange);
  return () => window.removeEventListener("drashx-layout", onChange);
}

export function Reader({
  initial,
  divisions,
  highlight,
  hebrewClass,
  greekClass,
}: {
  initial: ReaderChapter;
  divisions: PickerDivision[];
  highlight: VerseHighlight | null;
  hebrewClass: string;
  greekClass: string;
}) {
  const router = useRouter();
  const [chapters, setChapters] = useState<ReaderChapter[]>([initial]);
  const layout = useSyncExternalStore(subscribeLayout, readLayout, () => "both" as LayoutMode);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerBook, setPickerBook] = useState(initial.osis);
  const [visible, setVisible] = useState({
    slug: initial.slug,
    chapter: initial.chapter,
    title: initial.title,
  });
  const [error, setError] = useState<string | null>(null);
  const [activeHighlight, setActiveHighlight] = useState(highlight);
  const notice = initial.notice;
  const topRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const chaptersRef = useRef(chapters);
  const loading = useRef({ prev: false, next: false });
  const scrollAdjust = useRef<number | null>(null);
  const lastScroll = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);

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
    if (delta > 0) window.scrollTo(0, window.scrollY + delta);
  }, [chapters]);

  async function load(direction: "prev" | "next") {
    if (loading.current[direction]) return;
    const list = chaptersRef.current;
    const edge = direction === "next" ? list[list.length - 1] : list[0];
    const target = direction === "next" ? edge?.next : edge?.prev;
    if (!edge || !target) return;
    if (list.some((item) => item.slug === target.slug && item.chapter === target.chapter)) return;
    loading.current[direction] = true;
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
      if (window.location.pathname !== path) window.history.replaceState(null, "", path);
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

  function chooseLayout(mode: LayoutMode) {
    window.localStorage.setItem("drashx-reader-layout", mode);
    window.dispatchEvent(new Event("drashx-layout"));
  }

  const current = visible;
  const picked = divisions.flatMap((division) => division.books).find((book) => book.osis === pickerBook);

  return (
    <WordStudy>
    <div ref={rootRef} className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pb-16 sm:px-6">
      <div className="sticky top-16 z-20 -mx-4 mb-6 border-b border-zinc-200 bg-white/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 dark:border-zinc-800 dark:bg-zinc-950/95">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="rounded border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
            aria-expanded={pickerOpen}
            onClick={() => setPickerOpen((open) => !open)}
          >
            {current.title} {current.chapter}
          </button>
          <div className="ml-auto flex rounded border border-zinc-300 p-0.5 text-sm dark:border-zinc-700" role="group" aria-label="Text layout">
            {(
              [
                ["both", "Both"],
                ["original", "Original"],
                ["translation", "English"],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={layout === mode}
                className={`rounded px-2.5 py-1.5 ${layout === mode ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900" : ""}`}
                onClick={() => chooseLayout(mode)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {pickerOpen
          ? createPortal(
          <div className="fixed inset-0 z-50 overflow-auto bg-white p-4 dark:bg-zinc-950 sm:bg-black/40">
            <div className="mx-auto flex max-h-[100dvh] w-full max-w-lg flex-col gap-3 overflow-auto bg-white p-4 dark:bg-zinc-950 sm:mt-24 sm:max-h-[70vh] sm:rounded sm:border sm:border-zinc-200 sm:shadow-lg dark:sm:border-zinc-700">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">Books</p>
              <button type="button" className="px-2 py-1 text-sm" onClick={() => setPickerOpen(false)}>
                Close
              </button>
            </div>
            {picked ? (
              <div className="flex flex-col gap-3">
                <button type="button" className="self-start text-sm text-zinc-500" onClick={() => setPickerBook("")}>
                  All books
                </button>
                <p className="text-sm font-medium">{picked.title}</p>
                <div className="grid grid-cols-6 gap-2 sm:grid-cols-8">
                  {Array.from({ length: picked.chapters }, (_, index) => index + 1).map((number) => (
                    <button
                      key={number}
                      type="button"
                      className="rounded border border-zinc-200 py-2 text-sm dark:border-zinc-800"
                      onClick={() => {
                        setPickerOpen(false);
                        router.push(`/read/${picked.slug}/${number}`);
                      }}
                    >
                      {number}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {divisions.map((division) => (
                  <div key={division.id}>
                    <p className="mb-2 text-xs tracking-wide text-zinc-500">{division.title}</p>
                    <div className="grid grid-cols-2 gap-2">
                      {division.books.map((book) => (
                        <button
                          key={book.osis}
                          type="button"
                          className="rounded border border-zinc-200 px-2 py-2 text-left text-sm dark:border-zinc-800"
                          onClick={() => setPickerBook(book.osis)}
                        >
                          {book.title}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
            </div>
          </div>,
          document.body,
        )
          : null}
      </div>

      {notice ? <p className="mb-6 text-sm text-zinc-500">{notice}</p> : null}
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
          <header className="mb-4 scroll-mt-32">
            <p className="text-xs tracking-[0.16em] text-zinc-500">{chapter.workTitle}</p>
            <h2 className="text-2xl font-semibold">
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
              const showOriginal = layout !== "translation";
              const showEnglish = layout !== "original";
              const originalClass = chapter.direction === "rtl" ? hebrewClass : greekClass;
              return (
                <article
                  key={verse.osisId}
                  id={verse.osisId}
                  className={`scroll-mt-32 border-b border-zinc-100 py-4 dark:border-zinc-900 ${marked ? "bg-amber-50 dark:bg-amber-950/30" : ""}`}
                >
                  {verse.parashah ? (
                    <p className="mb-2 text-xs tracking-wide text-zinc-500">Parashah · {verse.parashah}</p>
                  ) : null}
                  <div className="flex gap-3">
                    <a href={`#${verse.osisId}`} className="w-8 shrink-0 pt-1 text-xs text-zinc-500">
                      {verse.number}
                    </a>
                    <div
                      className={`grid min-w-0 flex-1 gap-3 ${layout === "both" ? "md:grid-cols-2 md:gap-8" : ""}`}
                    >
                      {showOriginal ? (
                        verse.omittedInBase ? (
                          <p className="text-sm text-zinc-500">Not in the base critical edition.</p>
                        ) : (
                          <OriginalWords
                            osisId={verse.osisId}
                            original={verse.original}
                            dir={chapter.direction}
                            lang={chapter.direction === "rtl" ? "he" : "grc"}
                            className={`${originalClass} text-xl leading-loose ${chapter.direction === "rtl" ? "text-right" : ""}`}
                          />
                        )
                      ) : null}
                      {showEnglish ? (
                        <p className="text-sm leading-7 text-zinc-800 dark:text-zinc-200">{verse.translation}</p>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
      <div ref={bottomRef} className="h-px" aria-hidden />
      {error ? <p className="mt-4 text-sm text-red-700 dark:text-red-400">{error}</p> : null}
      <footer className="mt-10 flex flex-col gap-2 text-xs leading-5 text-zinc-500">
        <p>
          Hebrew: Open Scriptures Hebrew Bible, CC BY 4.0. English for the Tanakh: JPS 1917, public
          domain.
        </p>
        <p>
          Greek: SBL Greek New Testament, CC BY 4.0, copyright 2010 Society of Biblical Literature
          and Logos Bible Software. English for the New Testament: World English Bible, public
          domain.
        </p>
        <p>
          Word study: Open Scriptures Hebrew morphology (CC BY 4.0) with the Strong Hebrew lexicon
          (public domain). MorphGNT (CC BY-SA 3.0) with the Dodson Greek lexicon (public domain).
        </p>
      </footer>
    </div>
    </WordStudy>
  );
}
