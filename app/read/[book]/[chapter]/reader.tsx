"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { displayedVerseAddresses, projectVerseLabel, resolvesEnglishNumbering, verseNumberingName, type VerseNumbering } from "@/lib/verse-numbering";
import { readerPositionAge, readerPositionAnchor, serializeReaderPosition } from "@/lib/reader-resume";
import { sameReaderCollection } from "@/lib/library";
import { StatusNotice } from "@/app/components/status-notice";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { PROJECT_READER_SELECTION, READER_VISIBLE_REFERENCE, projectPassageHref, publicPassageHref } from "@/lib/project-passage";
import { ChapterArticleActions, VerseCard, useChapterRegistration } from "@/app/projects/[slug]/commentary/[book]/[chapter]/studio-shell";
import { loadAdjacentProjectChapter } from "@/app/projects/[slug]/commentary/[book]/[chapter]/chapter-batch";
import { hebrewBibleName, readerBookName, type ReaderNaming } from "@/lib/reader-names";
import { registerChapterDisplayOptions } from "@/app/components/reader-display-options";
import { PublicVerseTranslation } from "@/app/components/public-translation-choice";
import { Skeleton } from "@/app/components/skeleton";
import { useReaderPrefs } from "@/app/components/use-reader-prefs";
import { OriginalWords, WordStudy } from "@/app/components/word-study";
import type { ChapterPointer, ReaderChapter, VerseHighlight } from "@/lib/reader-types";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const toolbarButton =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-md-secondary-container px-4 text-sm font-medium text-md-on-secondary-container hover:bg-md-tonal-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

function PublicChapterLinks({ chapter }: { chapter: ReaderChapter }) {
  const renderLink = (target: ChapterPointer, direction: "prev" | "next") => {
    const Icon = direction === "prev" ? ChevronLeft : ChevronRight;
    return (
      <Link href={publicPassageHref(target.slug, target.chapter)} rel={direction} prefetch={false}
        className={`${toolbarButton} min-w-11 max-w-full text-start`}>
        {direction === "prev" && <Icon aria-hidden="true" className="size-4 shrink-0" />}
        <span><span className="sr-only">{direction === "prev" ? "Previous chapter: " : "Next chapter: "}</span>{target.title} {target.chapter}</span>
        {direction === "next" && <Icon aria-hidden="true" className="size-4 shrink-0" />}
      </Link>
    );
  };

  if (!chapter.prev && !chapter.next) return null;
  return (
    <nav aria-label={`Chapters around ${chapter.title} ${chapter.chapter}`} className="mt-2 flex flex-wrap gap-2">
      {chapter.prev && renderLink(chapter.prev, "prev")}
      {chapter.next && renderLink(chapter.next, "next")}
    </nav>
  );
}

export function Reader({
  initial,
  naming = "neutral",
  highlight,
  project,
  resumeVerse,
  positionCookie,
  numbering = "hebrew",
  introduction,
  hasIntroductions=false,
  verseStart = {},
  english = {},
}: {
  initial: ReaderChapter;
  naming?: ReaderNaming;
  highlight: VerseHighlight | null;
  project?: string;
  resumeVerse?: number;
  positionCookie?: string;
  numbering?: VerseNumbering;
  introduction?: ReactNode;
  hasIntroductions?: boolean;
  verseStart?: Record<string, ReactNode>;
  english?: Record<string, ReactNode>;
}) {
  const registerChapter=useChapterRegistration();
  const [adjacent,setAdjacent]=useState<Record<string,Awaited<ReturnType<typeof loadAdjacentProjectChapter>>>>({});
  const prefs = useReaderPrefs();
  const [chapters, setChapters] = useState<ReaderChapter[]>([initial]);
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
  const lastVisibleNumber = useRef("");
  const rootRef = useRef<HTMLDivElement>(null);
  const lastSavedPosition = useRef("");
  const settlingResume = useRef(false);
  useEffect(() => {
    chaptersRef.current = chapters;
    return registerChapterDisplayOptions(project, chapters);
  }, [chapters, project]);

  // Server refreshes recreate the verse array even if the passage did not
  // change. Scroll only when the actual destination changes, not after saves.
  const highlightedVerseId = activeHighlight ? initial.verses.find(item => item.number === activeHighlight.start)?.osisId : undefined;
  const resumeVerseId = !highlight && resumeVerse ? initial.verses.find(item => item.number === resumeVerse)?.osisId : undefined;
  useEffect(() => {
    if (!highlightedVerseId || rootRef.current?.closest("[data-studio-sheet-active]")) return;
    document.getElementById(highlightedVerseId)?.scrollIntoView({ block: "start" });
  }, [highlightedVerseId]);

  useEffect(() => {
    if (!resumeVerseId || rootRef.current?.closest("[data-studio-sheet-active]")) return;
    let stopped = false;
    let frame = 0;
    settlingResume.current = true;
    const align = () => {
      if (stopped) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!stopped && !rootRef.current?.closest("[data-studio-sheet-active]")) {
          document.getElementById(resumeVerseId)?.scrollIntoView({ block: "start", behavior: "instant" });
        }
      });
    };
    // A near-the-bottom verse can be temporarily unreachable while the
    // streamed layout is still growing. Re-align on those initial size changes.
    const observer = new ResizeObserver(align);
    observer.observe(document.body);
    if (rootRef.current) observer.observe(rootRef.current);
    const stop = () => {
      stopped = true;
      settlingResume.current = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
    const timeout = window.setTimeout(stop, 2000);
    const inputs = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    for (const event of inputs) window.addEventListener(event, stop, { passive: true, once: true });
    align();
    // Fonts can move verses after the first paint on a cold mobile load.
    void document.fonts.ready.then(align);
    return () => {
      window.clearTimeout(timeout);
      stop();
      for (const event of inputs) window.removeEventListener(event, stop);
    };
  }, [resumeVerseId]);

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
    if (loading.current[direction] || rootRef.current?.closest("[data-studio-sheet-active]")) return;
    const list = chaptersRef.current;
    const edge = direction === "next" ? list[list.length - 1] : list[0];
    const target = direction === "next" ? edge?.next : edge?.prev;
    if (!edge || !target || !sameReaderCollection(edge.slug, target.slug)) return;
    if (list.some((item) => item.slug === target.slug && item.chapter === target.chapter)) return;
    loading.current[direction] = true;
    setPending(direction);
    setError(null);
    try {
      let chapter:ReaderChapter;
      if(project){
        const data=await loadAdjacentProjectChapter({slug:project,book:target.slug,chapter:String(target.chapter)});
        chapter=data.chapter;
        if (rootRef.current?.closest("[data-studio-sheet-active]") || !sameReaderCollection(edge.slug, chapter.slug)) return;
        const key=`${chapter.slug}:${chapter.chapter}`;
        registerChapter(key,{panels:data.panels,introductionPanel:data.introductionPanel});
        setAdjacent(before=>({...before,[key]:data}));
      }else{
        const response=await fetch(`/api/read/${target.slug}/${target.chapter}`);
        if(!response.ok) throw new Error("Could not load that chapter.");
        chapter=await response.json() as ReaderChapter;
        if (rootRef.current?.closest("[data-studio-sheet-active]") || !sameReaderCollection(edge.slug, chapter.slug)) return;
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
    let frame = 0;
    const onScroll = () => {
      frame = 0;
      if (!root.isConnected || root.closest("[hidden], [data-studio-sheet-active]") || root.getClientRects().length === 0) return;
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

      const header = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--site-header-height"));
      const threshold = (Number.isFinite(header) ? header : 72) + 16;
      // A heading above the reading line is not enough: the whole chapter
      // may already be offscreen. In the gap, use the next visible chapter,
      // including just after compensation for a prepended chapter.
      let current: HTMLElement | undefined;
      let nextVisible: HTMLElement | undefined;
      for (const node of nodes) {
        const bounds = node.getBoundingClientRect();
        if (bounds.bottom <= threshold) continue;
        if (bounds.top <= threshold) current = node;
        else { nextVisible = node; break; }
      }
      // Prepending a chapter can leave only a few pixels of its previous
      // neighbor at the reading line. Don't let that sliver replace the
      // chapter the reader can actually see below it.
      const previousTail = current && nextVisible && nextVisible.getBoundingClientRect().top < window.innerHeight
        && current.getBoundingClientRect().bottom - threshold < 24;
      const visible = previousTail ? nextVisible : current ?? nextVisible;
      if (positionCookie && !settlingResume.current && visible?.dataset.slug && visible.dataset.chapter) {
        // Track the line just inside the reading area, below sticky chrome and
        // scroll margin. Use the verse's text card rather than any front matter.
        const readingLine = threshold + 20;
        const item = visible === current ? [...visible.querySelectorAll<HTMLElement>("[data-reading-verse] > article")]
          .find(node => {
            const rect = node.getBoundingClientRect();
            return rect.bottom > readingLine && rect.top <= readingLine;
          })?.parentElement : undefined;
        const value = serializeReaderPosition({
          project, book: visible.dataset.slug, chapter: Number(visible.dataset.chapter),
          verse: item ? Number(item.dataset.readingVerse) : undefined,
        });
        if (value !== lastSavedPosition.current) {
          document.cookie = `${positionCookie}=${value}; Path=/; Max-Age=${readerPositionAge}; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
          lastSavedPosition.current = value;
        }
      }
      if (!visible) return;
      const slug = visible.dataset.slug;
      const chapter = visible.dataset.chapter;
      const title = visible.dataset.title;
      if (!slug || !chapter || !title) return;
      const path=project?projectPassageHref(project,slug,Number(chapter)):`/read/${slug}/${chapter}`;
      const displayChapter = numbering === "english"
        ? Number([...visible.querySelectorAll<HTMLElement>("[data-numbered-chapter]")]
            .findLast(element => element.getBoundingClientRect().top < threshold)?.dataset.numberedChapter ?? visible.dataset.initialDisplayChapter ?? chapter)
        : Number(chapter);
      const visibleNumber = `${path}:${displayChapter}`;
      const pathChanged = window.location.pathname !== path;
      if(pathChanged){
        // Use the Navigation API patch without passing Next’s internal state.
        window.history.replaceState(null,"",path);
        window.dispatchEvent(new CustomEvent(PROJECT_READER_SELECTION,{detail:{book:slug,chapter:Number(chapter),pathname:path,requested:null,displayChapter}}));
      } else if (lastVisibleNumber.current !== visibleNumber) {
        // A passage jump can already have the correct URL while the shared
        // header's routing hook still reflects the earlier scroll-only path.
        window.dispatchEvent(new CustomEvent(READER_VISIBLE_REFERENCE,{detail:{book:slug,chapter:Number(chapter),pathname:path,displayChapter}}));
      }
      lastVisibleNumber.current = visibleNumber;
      if (slug !== initial.slug || Number(chapter) !== initial.chapter) setActiveHighlight(null);
    };
    const requestScroll = () => { if (!frame) frame = requestAnimationFrame(onScroll); };
    requestScroll();
    window.addEventListener("scroll", requestScroll, { passive: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", requestScroll);
    };
  }, [initial.chapter, initial.slug, numbering, project, positionCookie, load]);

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

  const sideBySide = prefs.layout === "side" && prefs.show === "both";
  const shell = sideBySide ? "md:max-w-[162ch]" : "md:max-w-[82ch]";

  return (
    <WordStudy project={project} naming={naming} numbering={numbering}>
      <div ref={rootRef} className={`mx-auto flex w-full flex-1 flex-col px-4 pb-16 pt-4 md:px-6 [overflow-anchor:none] ${shell}`}>
        <p className="sr-only" aria-live="polite">
          {pending ? "Loading the chapter." : ""}
        </p>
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
          const alternate = numbering === "english" && resolvesEnglishNumbering(chapter.osis);
          const displayChapters = alternate ? [...new Set(chapter.verses.flatMap(verse =>
            displayedVerseAddresses(numbering, chapter.osis, {chapter: chapter.chapter, verse: verse.number}).map(address => address.chapter),
          ))] : [chapter.chapter];
          const firstDisplayChapter = displayChapters[0] ?? chapter.chapter;
          const chapterLabel = `${readerBookName(naming, chapter.slug, chapter.title)} ${displayChapters.length > 1 ? `${firstDisplayChapter}–${displayChapters.at(-1)}` : firstDisplayChapter}`;
          const showArticleActions = first ? hasIntroductions : Boolean(extra?.introductionPanel);
          return (
          <section
            key={`${chapter.slug}-${chapter.chapter}`}
            data-reader-chapter
            data-reader-key={key}
            data-slug={chapter.slug}
            data-chapter={chapter.chapter}
            data-title={readerBookName(naming, chapter.slug, chapter.title)}
            data-initial-display-chapter={firstDisplayChapter}
            className="mb-10"
          >
            <header id={showArticleActions ? `introductions-${chapter.slug}-${chapter.chapter}` : undefined}
              className="mb-4 scroll-mt-[calc(var(--site-header-height,7.5625rem)+1rem)] md:scroll-mt-[calc(var(--site-header-height,4.3125rem)+1rem)]">
              {chapter.chapter === 1 && <p className="text-xs font-semibold tracking-[0.12em] uppercase text-fg-secondary">{chapter.direction === "rtl" ? hebrewBibleName(naming) : chapter.workTitle}</p>}
              <div className="flex min-w-0 items-center gap-2">
                <Heading className="min-w-0 font-display text-3xl leading-tight font-semibold tracking-tight [overflow-wrap:anywhere]">{chapterLabel}</Heading>
                {showArticleActions && <ChapterArticleActions chapter={key} label={chapterLabel} />}
              </div>
              {alternate && <p className="mt-1 text-xs text-fg-secondary">{verseNumberingName(numbering)}</p>}
              {!project && first && <PublicChapterLinks chapter={chapter} />}
            </header>
            {!showArticleActions && (first ? introduction : extra?.fallbackIntro)}
            {extra?.notice && <StatusNotice tone="warning">{extra.notice}</StatusNotice>}
            <div className="flex flex-col">
              {chapter.verses.map((verse) => {
                const canonical = {chapter: chapter.chapter, verse: verse.number};
                const displayedChapter = alternate ? displayedVerseAddresses(numbering, chapter.osis, canonical)[0]?.chapter : undefined;
                const displayLabel = alternate ? projectVerseLabel(numbering, chapter.osis, canonical) : undefined;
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
                  <div key={verse.osisId} data-numbered-chapter={displayedChapter} data-reading-verse={verse.number}>
                    {(first?verseStart:extra?.verseStart)?.[verse.osisId]}
                    <VerseCard resumeAnchor={readerPositionAnchor(chapter.slug, chapter.chapter, verse.number)} passage={{ id: verse.osisId, book: chapter.slug, chapter: chapter.chapter, verse: verse.number, title: readerBookName(naming, chapter.slug, chapter.title) }} displayLabel={displayLabel} marked={marked} permalink={!project && (verse.original.trim() || verse.translation.trim()) ? `${publicPassageHref(chapter.slug, chapter.chapter)}/${verse.number}` : undefined}>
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
                        {showEnglish && ((first?english:extra?.english)?.[verse.osisId] ?? <PublicVerseTranslation book={chapter.slug} project={project} alternatives={verse.publicTranslationTexts} choices={chapter.publicTranslationChoices}>
                          <p lang="en" className="scripture-en">{verse.translation}</p>
                        </PublicVerseTranslation>)}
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
