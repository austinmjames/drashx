"use client";

import { StatusNotice } from "@/app/components/status-notice";
import { ArrowLeft, BookOpen, ChevronDown, LibraryBig, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { PROJECT_READER_SELECTION, projectPassageHref, publicPassageHref } from "@/lib/project-passage";
import { IntroductionsButton, VerseCard, useChapterRegistration } from "@/app/projects/[slug]/commentary/[book]/[chapter]/studio-shell";
import { loadAdjacentProjectChapter } from "@/app/projects/[slug]/commentary/[book]/[chapter]/chapter-batch";
import { ReaderOptions } from "@/app/components/reader-options";
import { useOverlayScroll } from "@/app/components/use-overlay-scroll";
import { Skeleton } from "@/app/components/skeleton";
import { useReaderPrefs } from "@/app/components/use-reader-prefs";
import { OriginalWords, WordStudy } from "@/app/components/word-study";
import type { PickerDivision, ReaderChapter, VerseHighlight } from "@/lib/reader-types";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const toolbarButton =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-md-secondary-container px-4 text-sm font-medium text-md-on-secondary-container hover:bg-md-tonal-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

export function Reader({
  initial,
  divisions,
  highlight,
  project,
  introduction,
  hasIntroductions=false,
  verseStart = {},
  english = {},
}: {
  initial: ReaderChapter;
  divisions: PickerDivision[];
  highlight: VerseHighlight | null;
  project?: string;
  introduction?: ReactNode;
  hasIntroductions?: boolean;
  verseStart?: Record<string, ReactNode>;
  english?: Record<string, ReactNode>;
}) {
  const router = useRouter();
  const registerChapter=useChapterRegistration();
  const [adjacent,setAdjacent]=useState<Record<string,Awaited<ReturnType<typeof loadAdjacentProjectChapter>>>>({});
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
  const scrollAdjust = useRef<{key:string; top:number}|null>(null);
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
    const {key,top}=scrollAdjust.current;
    scrollAdjust.current=null;
    const anchor=rootRef.current?.querySelector<HTMLElement>(`[data-reader-key="${CSS.escape(key)}"]`);
    if(anchor) {
      const delta=anchor.getBoundingClientRect().top-top;
      if(delta) window.scrollBy(0,delta);
    }
  }, [chapters, pending]);

  useIsoLayoutEffect(() => {
    const height = prevSkeletonRef.current?.offsetHeight ?? 0;
    const previous = seenPrevSkeleton.current;
    seenPrevSkeleton.current = height;
    if (height > previous) window.scrollBy(0, height - previous);
  }, [pending]);

  const load=useCallback(async(direction: "prev" | "next")=>{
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
      let chapter:ReaderChapter;
      if(project){
        const data=await loadAdjacentProjectChapter({slug:project,book:target.slug,chapter:String(target.chapter)});
        chapter=data.chapter;
        const key=`${chapter.slug}:${chapter.chapter}`;
        registerChapter(key,{panels:data.panels,introductionPanel:data.introductionPanel});
        setAdjacent(before=>({...before,[key]:data}));
      }else{
        const response=await fetch(`/api/read/${target.slug}/${target.chapter}`);
        if(!response.ok) throw new Error("Could not load that chapter.");
        chapter=await response.json() as ReaderChapter;
      }
      if(direction==="prev"){
        const key=`${edge.slug}:${edge.chapter}`;
        const anchor=rootRef.current?.querySelector<HTMLElement>(`[data-reader-key="${CSS.escape(key)}"]`);
        if(anchor)scrollAdjust.current={key,top:anchor.getBoundingClientRect().top};
      }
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
  },[project,registerChapter]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onScroll = () => {
      if (!root.isConnected || root.closest("[hidden]") || root.getClientRects().length === 0) return;
      const nodes = root.querySelectorAll<HTMLElement>("[data-reader-chapter]");
      const ownsLocation = [...nodes].some(
        (node) => window.location.pathname === (project ? projectPassageHref(project,node.dataset.slug??"",Number(node.dataset.chapter)) : `/read/${node.dataset.slug}/${node.dataset.chapter}`),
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
      const path=project?projectPassageHref(project,slug,Number(chapter)):`/read/${slug}/${chapter}`;
      if(window.location.pathname!==path){
        window.history.replaceState(window.history.state,"",path);
        if(project)window.dispatchEvent(new CustomEvent(PROJECT_READER_SELECTION,{detail:{book:slug,chapter:Number(chapter),pathname:path,requested:null}}));
      }
      setVisible((item) =>
        item.slug === slug && item.chapter === Number(chapter) ? item : { slug, chapter: Number(chapter), title },
      );
      if (slug !== initial.slug || Number(chapter) !== initial.chapter) setActiveHighlight(null);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [initial.chapter, initial.slug, project, load]);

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
  }, [load]);

  useEffect(()=>{
    if(!project || !topRef.current) return;
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting))void load("prev");
    },{rootMargin:"80px 0px 0px"});
    observer.observe(topRef.current);
    return ()=>observer.disconnect();
  },[project,load]);

  const current = visible;
  const picked = divisions.flatMap((division) => division.books).find((book) => book.osis === pickerBook);
  const sideBySide = prefs.layout === "side" && prefs.show === "both";
  const shell = project ? "" : sideBySide ? "lg:max-w-[1120px]" : "md:max-w-[720px]";
  const chapterHref = (book: string, chapter: number) => project ? projectPassageHref(project, book, chapter) : publicPassageHref(book, chapter);

  return (
    <WordStudy>
      <div ref={rootRef} className={`mx-auto flex w-full flex-1 flex-col px-4 pb-16 md:px-6 [overflow-anchor:none] ${shell}`}>
        <p className="sr-only" aria-live="polite">
          {pending ? "Loading the chapter." : ""}
        </p>
        <div className="sticky top-[var(--site-header-height,7.5625rem)] z-20 -mx-4 mb-6 bg-canvas px-4 py-2 md:top-[var(--site-header-height,4.3125rem)] md:-mx-6 md:px-6">
          <div className="flex min-w-0 items-center gap-2 rounded-2xl bg-md-surface-container p-1.5">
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
            <div className="ms-auto flex min-w-0 shrink-0 items-center gap-1">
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
          className="dx-scroll fixed inset-x-0 top-auto bottom-0 m-0 max-h-[85dvh] w-full max-w-full overflow-auto overscroll-contain rounded-t-[1.75rem] bg-md-dialog p-0 text-fg-primary shadow-xl backdrop:bg-scrim/45 md:inset-0 md:m-auto md:h-fit md:max-h-[75dvh] md:max-w-lg md:rounded-[1.75rem]"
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
                      className="min-h-11 rounded-xl border border-border-control bg-surface text-sm font-medium aria-[current=page]:bg-md-primary-container aria-[current=page]:text-md-on-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                      onClick={() => {
                        closePicker();
                        router.push(chapterHref(picked.slug, number));
                      }}
                    >
                      {number}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid gap-4">
                {divisions.length === 0 && <p className="text-sm leading-6 text-fg-secondary">There are no loaded books yet.</p>}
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
                  <LibraryBig aria-hidden="true" className="size-4" strokeWidth={1.65} /> Browse texts
                </Link>
              </div>
            )}
          </div>
        </dialog>

        {notice ? <p className="mb-6 text-sm text-fg-secondary">{notice}</p> : null}

        {pending === "prev" ? (
          <div ref={prevSkeletonRef}>
            <BatchSkeleton />
          </div>
        ) : null}
        <div ref={topRef} className="h-px" aria-hidden />
        {chapters.map((chapter) => {
          const first=chapter.slug===initial.slug&&chapter.chapter===initial.chapter;
          const Heading=first?"h1":"h2";
          const key=`${chapter.slug}:${chapter.chapter}`;
          const extra=adjacent[key];
          return (
          <section
            key={`${chapter.slug}-${chapter.chapter}`}
            data-reader-chapter
            data-reader-key={key}
            data-slug={chapter.slug}
            data-chapter={chapter.chapter}
            data-title={chapter.title}
            className="mb-10"
          >
            <header className="mb-4 scroll-mt-[calc(var(--site-header-height,7.5625rem)+5rem)] md:scroll-mt-[calc(var(--site-header-height,4.3125rem)+5rem)]">
              <p className="text-xs font-semibold tracking-[0.12em] uppercase text-fg-secondary">{chapter.workTitle}</p>
              <Heading className="font-display text-3xl leading-tight font-semibold tracking-tight">
                {chapter.title} {chapter.chapter}
              </Heading>
            </header>
            {(first?hasIntroductions:Boolean(extra?.introductionPanel)) ? <IntroductionsButton chapter={key}/> : first?introduction:extra?.fallbackIntro}
            {extra?.notice && <StatusNotice tone="warning">{extra.notice}</StatusNotice>}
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
                  <div key={verse.osisId}>
                    {(first?verseStart:extra?.verseStart)?.[verse.osisId]}
                    <VerseCard passage={{ id: verse.osisId, book: chapter.slug, chapter: chapter.chapter, verse: verse.number, title: chapter.title }} marked={marked}>
                      {verse.parashah && <p className="mb-2 text-xs tracking-wide text-fg-secondary">Parashah · {verse.parashah}</p>}
                      <div className={`min-w-0 ${sideBySide ? `flex flex-col gap-3 ${project ? "lg:grid lg:grid-cols-2 lg:gap-5" : "md:grid md:grid-cols-2 md:gap-6"}` : "flex flex-col gap-3"}`}>
                        {showOriginal && (verse.omittedInBase ? (
                          <p className="text-sm text-fg-secondary">Not in the base critical edition.</p>
                        ) : (
                          <OriginalWords
                            osisId={verse.osisId}
                            original={verse.original}
                            dir={chapter.direction}
                            lang={chapter.direction === "rtl" ? "he" : "grc"}
                            className={scriptClass}
                          />
                        ))}
                        {showEnglish && ((first?english:extra?.english)?.[verse.osisId] ?? <p lang="en" className="scripture-en">{verse.translation}</p>)}
                      </div>
                    </VerseCard>
                  </div>
                );
              })}
            </div>
          </section>
          );
        })}
        {project && <nav aria-label="Adjacent chapters" className="flex flex-wrap gap-2">
          {chapters[0]?.prev && <button type="button" disabled={pending==="prev"} className={toolbarButton} onClick={()=>void load("prev")}>Load previous chapter</button>}
          {chapters.at(-1)?.next && <button type="button" disabled={pending==="next"} className={toolbarButton} onClick={()=>void load("next")}>Load next chapter</button>}
        </nav>}
        {pending === "next" ? <BatchSkeleton /> : null}
        <div ref={bottomRef} className="h-px" aria-hidden />
        {error ? (
          <div className="mt-4"><StatusNotice tone="error">{error}</StatusNotice></div>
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
