"use client";

import {actionButtonClass} from "@/app/components/action-button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { displayedVerseAddresses, projectVerseLabel, resolvesEnglishNumbering, verseNumberingName, type VerseNumbering } from "@/lib/verse-numbering";
import { fragmentVerse } from "@/lib/verse-link";
import { readerPositionAge, readerPositionAnchor, serializeReaderPosition } from "@/lib/reader-resume";
import { sameReaderCollection } from "@/lib/library";
import { StatusNotice } from "@/app/components/status-notice";
import { pageTitleRowClass } from "@/app/components/page-back-link";
import { startTransition, useCallback, useEffect, useLayoutEffect, useRef, useState, useMemo, type ReactNode } from "react";
import { PROJECT_READER_SELECTION, READER_VISIBLE_REFERENCE, projectPassageHref, publicPassageHref } from "@/lib/project-passage";
import { ViewMenu } from "@/app/projects/[slug]/commentary/[book]/[chapter]/view-menu";
import { ChapterArticleActions, VerseCard, useChapterRegistration } from "@/app/projects/[slug]/commentary/[book]/[chapter]/studio-shell";
import { loadAdjacentProjectChapter } from "@/app/projects/[slug]/commentary/[book]/[chapter]/chapter-batch";
import { hebrewBibleName, readerBookName, type ReaderNaming } from "@/lib/reader-names";
import { TRANSLATION_COVERAGE_CHANGED,type ChapterCoverage,type TranslationCoverageChange,type VerseCoverageRow } from "@/lib/reader-coverage";
import { registerChapterDisplayOptions } from "@/app/components/reader-display-options";
import { PublicVerseTranslation } from "@/app/components/public-translation-choice";
import { StickyChapterHeader } from "@/app/components/sticky-chapter-header";
import { numberedChapterIndex, type ChapterIndex } from "@/lib/reader-navigation";
import { Skeleton } from "@/app/components/skeleton";
import { useReaderPrefs } from "@/app/components/use-reader-prefs";
import {OriginalSourceScope,OriginalSourceLabel,OriginalSourceVerse} from "@/app/components/public-original-source";
import { QuranAttribution } from "@/app/components/quran-section-reader";
import { OriginalWords, WordStudy } from "@/app/components/word-study";
import { scriptureHtmlLang, scriptureScriptClass, wordStudyLang } from "@/lib/scripture-display";
import {PersonalReadingScope,PersonalMarkAction,PersonalMarkedText} from "@/app/components/personal-reading-marks";
import type { ChapterPointer, ReaderChapter, VerseHighlight } from "@/lib/reader-types";

type BatchDirection = "prev" | "next";
const nearChapter = 120;
const maxChapterLead = 1440;

function nextChapterLead(viewport: number) {
  const network = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (network?.saveData || network?.effectiveType === "slow-2g" || network?.effectiveType === "2g") return nearChapter;
  return Math.min(maxChapterLead, Math.max(800, Math.round(viewport * 1.35)));
}

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const toolbarButton = actionButtonClass("tonal");
const chapterNavigationButton =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-secondary hover:bg-md-tonal-hover hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

function PublicChapterLinks({ chapter, naming }: { chapter: ReaderChapter; naming: ReaderNaming }) {
  const renderLink = (target: ChapterPointer, direction: "prev" | "next") => {
    const Icon = direction === "prev" ? ChevronLeft : ChevronRight;
    const label = `${direction === "prev" ? "Previous" : "Next"} chapter: ${readerBookName(naming,target.slug,target.title)} ${target.chapter}`;
    return (
      <Link href={publicPassageHref(target.slug, target.chapter)} rel={direction} prefetch={false}
        aria-label={label} title={label} className={chapterNavigationButton}>
        <Icon aria-hidden="true" className="size-5" />
      </Link>
    );
  };

  if (!chapter.prev && !chapter.next) return null;
  return (
    <nav aria-label={`Chapters around ${readerBookName(naming,chapter.slug,chapter.title)} ${chapter.chapter}`} className="flex shrink-0 items-center gap-1">
      {chapter.prev && renderLink(chapter.prev, "prev")}
      {chapter.next && renderLink(chapter.next, "next")}
    </nav>
  );
}

export function Reader({
  initial,
  chapterIndex,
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
  coverage,
  personalMarks=false,
  study,
}: {
  initial: ReaderChapter;
  chapterIndex: ChapterIndex;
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
  coverage?: ChapterCoverage;
  personalMarks?: boolean;
  /** Notes and related verses for the chapter that was opened. */
  study?: ReactNode;
}) {
  const registerChapter=useChapterRegistration();
  const pickerChapters=useMemo(()=>numberedChapterIndex(chapterIndex,numbering),[chapterIndex,numbering]);
  const [visibleNumber,setVisibleNumber]=useState<{slug:string;chapter:number;display:number}|null>(null);
  const [adjacent,setAdjacent]=useState<Record<string,Awaited<ReturnType<typeof loadAdjacentProjectChapter>>>>({});
  const prefs = useReaderPrefs();
  const [localCoverage,setLocalCoverage]=useState<Record<number,{edited:boolean;snapshot:VerseCoverageRow}>>({});
  useEffect(()=>{
    if(!project)return;
    const listener=(event:Event)=>{
      const detail=(event as CustomEvent<TranslationCoverageChange>).detail;
      if(detail?.project!==project)return;
      const snapshot=[coverage,...Object.values(adjacent).map(c=>c.coverage)].flatMap(c=>Object.values(c??{})).find(c=>c.verseId===detail.verseId);
      if(snapshot)setLocalCoverage(previous=>({...previous,[detail.verseId]:{edited:detail.edited,snapshot}}));
    };
    window.addEventListener(TRANSLATION_COVERAGE_CHANGED,listener);
    return ()=>window.removeEventListener(TRANSLATION_COVERAGE_CHANGED,listener);
  },[project,coverage,adjacent]);
  const [chapters, setChapters] = useState<ReaderChapter[]>([initial]);
  const [errors, setErrors] = useState({ prev: false, next: false });
  const [pending, setPending] = useState({ prev: false, next: false });
  const [nextNear, setNextNear] = useState(false);
  const [activeHighlight, setActiveHighlight] = useState(highlight);
  const notice = initial.notice;
  const topRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const chaptersRef = useRef(chapters);
  const loadedKeys = useRef(new Set([`${initial.slug}:${initial.chapter}`]));
  const loading = useRef({ prev: false, next: false });
  const stalled = useRef({ prev: false, next: false });
  const scrollAdjust = useRef<{key:string; /** Distance from the top of the page, so scrolling while a chapter loads does not count as movement. */ offset:number}|null>(null);
  const prependSelection = useRef<{key:string; y:number}|null>(null);
  const lastScroll = useRef(0);
  const readingForward = useRef(true);
  const lastVisibleNumber = useRef("");
  const rootRef = useRef<HTMLDivElement>(null);
  const lastSavedPosition = useRef("");
  const settlingResume = useRef(false);
  useIsoLayoutEffect(() => {
    chaptersRef.current = chapters;
  }, [chapters]);
  useEffect(() => registerChapterDisplayOptions(project, chapters), [chapters, project]);

  // Server refreshes recreate the verse array even if the passage did not
  // change. Scroll only when the actual destination changes, not after saves.
  const highlightedVerseId = activeHighlight ? initial.verses.find(item => item.number === activeHighlight.start)?.osisId : undefined;
  const resumeVerseId = !highlight && resumeVerse ? initial.verses.find(item => item.number === resumeVerse)?.osisId : undefined;
  useEffect(() => {
    if (!highlightedVerseId || rootRef.current?.closest("[data-studio-sheet-active]")) return;
    document.getElementById(highlightedVerseId)?.scrollIntoView({ block: "start" });
  }, [highlightedVerseId]);
  // A link to a verse on this page (#verse-number-3) marks and opens that verse. The browser cannot do it itself when the
  // reader arrives by a link, because the verses are not on the page yet.
  useEffect(() => {
    if (project || highlight || resumeVerse) return;
    const target = fragmentVerse(window.location.hash);
    if (!target || !initial.verses.some(item => item.number === target)) return;
    const frame = requestAnimationFrame(() => setActiveHighlight({ start: target, end: target }));
    return () => cancelAnimationFrame(frame);
    // Only where the page opened; later scrolling must not move the reader back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    const {key,offset}=scrollAdjust.current;
    const root=rootRef.current;
    const anchor=root?.querySelector<HTMLElement>(`[data-reader-key="${CSS.escape(key)}"] [data-reader-chapter-intro]`);
    if(anchor) {
      const delta=anchor.getBoundingClientRect().top+window.scrollY-offset;
      if(delta) window.scrollBy({top:delta,behavior:"instant"});
      // Hold on until the previous chapter is in place; the next one may arrive first.
      scrollAdjust.current=pending.prev?{key,offset:offset+delta}:null;
      const header=root?.querySelector<HTMLElement>("[data-reader-sticky-header]");
      const heading=anchor.parentElement?.querySelector<HTMLElement>("[data-reader-chapter-heading]:not([data-reader-heading-hidden])");
      // Prepending above a directly opened chapter can expose its formerly
      // hidden heading below the sticky line. Keep its existing selection
      // without moving the reading anchor just to make that heading cross.
      if(header?.dataset.readerHeaderKey===key && heading && heading.getBoundingClientRect().top>header.getBoundingClientRect().bottom+1) {
        prependSelection.current={key,y:window.scrollY};
      }
    }
  }, [chapters, pending, errors]);

  const load=useCallback(async(direction: BatchDirection, retry = false)=>{
    if (loading.current[direction] || (!retry && stalled.current[direction])
      || rootRef.current?.closest("[data-studio-sheet-active]")) return;
    const list = chaptersRef.current;
    const edge = direction === "next" ? list[list.length - 1] : list[0];
    const target = direction === "next" ? edge?.next : edge?.prev;
    if (!edge || !target || !sameReaderCollection(edge.slug, target.slug)) return;
    const targetKey = `${target.slug}:${target.chapter}`;
    if (loadedKeys.current.has(targetKey)) return;
    const holdPreviousAnchor = () => {
      if (direction !== "prev") return;
      const key = `${edge.slug}:${edge.chapter}`;
      const anchor = rootRef.current?.querySelector<HTMLElement>(`[data-reader-key="${CSS.escape(key)}"] [data-reader-chapter-intro]`);
      if (anchor) scrollAdjust.current = { key, offset: anchor.getBoundingClientRect().top + window.scrollY };
    };
    loading.current[direction] = true;
    stalled.current[direction] = false;
    holdPreviousAnchor();
    setPending(current => ({ ...current, [direction]: true }));
    if (retry) setErrors(current => ({ ...current, [direction]: false }));
    let placed = false;
    try {
      let chapter:ReaderChapter, register: (() => void) | undefined;
      if(project){
        const data=await loadAdjacentProjectChapter({slug:project,book:target.slug,chapter:String(target.chapter)});
        chapter=data.chapter;
        if (rootRef.current?.closest("[data-studio-sheet-active]") || !sameReaderCollection(edge.slug, chapter.slug)) return;
        const key=`${chapter.slug}:${chapter.chapter}`;
        register=()=>{
          registerChapter(key,{panels:data.panels,panelRevisions:data.panelRevisions,introductionPanel:data.introductionPanel});
          setAdjacent(before=>({...before,[key]:data}));
        };
      }else{
        const response=await fetch(`/api/read/${target.slug}/${target.chapter}`);
        if(!response.ok) throw new Error("Could not load that chapter.");
        chapter=await response.json() as ReaderChapter;
        if (rootRef.current?.closest("[data-studio-sheet-active]") || !sameReaderCollection(edge.slug, chapter.slug)) return;
      }
      // Keep each successful adjacent load for the lifetime of this reader.
      // Mark it before React commits so observer callbacks cannot reissue it.
      loadedKeys.current.add(targetKey);
      loadedKeys.current.add(`${chapter.slug}:${chapter.chapter}`);
      // A project chapter can still be waiting for its code. A transition keeps the page as it is
      // until the chapter is ready; without it the reader blanks and loses the reading position.
      holdPreviousAnchor();
      startTransition(() => {
        register?.();
        setChapters((current) => {
          if (current.some((item) => item.slug === chapter.slug && item.chapter === chapter.chapter)) {
            return current;
          }
          return direction === "next" ? [...current, chapter] : [chapter, ...current];
        });
        setPending(current => ({ ...current, [direction]: false }));
      });
      placed = true;
    } catch {
      // A true failure stays put until the reader explicitly retries. Scroll
      // callbacks must not keep starting the same failed request.
      stalled.current[direction] = true;
      setErrors(current => ({ ...current, [direction]: true }));
    } finally {
      loading.current[direction] = false;
      if (!placed) {
        // Keep the existing chapter in place as the placeholder becomes a retry, or nothing.
        holdPreviousAnchor();
        setPending(current => ({ ...current, [direction]: false }));
      }
    }
  },[project,registerChapter]);

  const maybeWarmNext = useCallback(() => {
    const root = rootRef.current;
    const marker = bottomRef.current;
    if (!root?.isConnected || !marker || !readingForward.current
      || root.closest("[hidden], [data-studio-sheet-active]")) return;
    const viewport = window.innerHeight;
    if (marker.getBoundingClientRect().top > viewport + nextChapterLead(viewport)) return;
    const edge = chaptersRef.current.at(-1);
    if (!edge?.next || !sameReaderCollection(edge.slug, edge.next.slug)) return;
    const node = root.querySelector<HTMLElement>(`[data-reader-key="${CSS.escape(`${edge.slug}:${edge.chapter}`)}"]`);
    // A warm chapter below the viewport becomes the new edge. Don't chain
    // requests into it until the user reaches that chapter.
    if (!node || node.getBoundingClientRect().top >= viewport - 80) return;
    void load("next");
  }, [load]);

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
      const delta = y - lastScroll.current;
      const goingUp = delta < -8;
      if (Math.abs(delta) > 8) readingForward.current = !goingUp;
      lastScroll.current = y;
      if (!goingUp) maybeWarmNext();
      const top = topRef.current?.getBoundingClientRect().top ?? -1;
      if (goingUp && top > -40 && top < 240) void load("prev");

      const header = root.querySelector<HTMLElement>("[data-reader-sticky-header]");
      // The shared row never moves between sections. Change the title when
      // the next section reaches the reading line just below it.
      const threshold = (header?.getBoundingClientRect().bottom ?? 128) + 1;
      // The in-flow heading marks the chapter boundary. Keep the current
      // title during the gap before the next heading reaches the reading line,
      // including on reverse scrolling. Each loaded section stays in the DOM.
      let current: HTMLElement | undefined;
      let nextVisible: HTMLElement | undefined;
      for (const node of nodes) {
        const heading = node.querySelector<HTMLElement>("[data-reader-chapter-heading]:not([data-reader-heading-hidden])");
        const start = (heading ?? node).getBoundingClientRect().top;
        if (start <= threshold) current = node;
        else { nextVisible = node; break; }
      }
      let visible = current ?? nextVisible;
      const held=prependSelection.current;
      if(held){
        const node=[...nodes].find(node=>node.dataset.readerKey===held.key);
        const heading=node?.querySelector<HTMLElement>("[data-reader-chapter-heading]:not([data-reader-heading-hidden])");
        if(!node || !heading || heading.getBoundingClientRect().top<=threshold || y<held.y-2){
          prependSelection.current=null;
        }else{
          // Ignore compensated scroll and forward movement toward the heading;
          // only deliberate reverse motion releases the hold before crossing.
          held.y=Math.max(held.y,y);
          visible=node;
        }
      }
      if (positionCookie && !prependSelection.current && !settlingResume.current && visible?.dataset.slug && visible.dataset.chapter && visible.getBoundingClientRect().bottom > threshold) {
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
      if(lastVisibleNumber.current !== visibleNumber)setVisibleNumber({slug,chapter:Number(chapter),display:displayChapter});
      lastVisibleNumber.current = visibleNumber;
      if (slug !== initial.slug || Number(chapter) !== initial.chapter) setActiveHighlight(null);
    };
    const requestScroll = () => { if (!frame) frame = requestAnimationFrame(onScroll); };
    requestScroll();
    window.addEventListener("scroll", requestScroll, { passive: true });
    const resize = new ResizeObserver(requestScroll);
    resize.observe(root);
    return () => {
      resize.disconnect();
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", requestScroll);
    };
  }, [initial.chapter, initial.slug, numbering, project, positionCookie, load, maybeWarmNext]);

  useEffect(() => {
    const marker = bottomRef.current;
    if (!marker) return;
    const warm = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) maybeWarmNext();
    }, {rootMargin: `0px 0px ${maxChapterLead}px 0px`});
    const near = new IntersectionObserver(entries => {
      const visible = Boolean(entries.at(-1)?.isIntersecting);
      setNextNear(visible);
      if (visible) maybeWarmNext();
    }, {rootMargin: `0px 0px ${nearChapter}px 0px`});
    warm.observe(marker);
    near.observe(marker);
    return () => {
      warm.disconnect();
      near.disconnect();
    };
  }, [maybeWarmNext]);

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
  const verseLayout = sideBySide ? `flex flex-col gap-3 ${project ? "lg:grid lg:grid-cols-2 lg:gap-5" : "md:grid md:grid-cols-2 md:gap-6"}` : "flex flex-col gap-3";
  const nextLoadingInView = pending.next && nextNear;
  const batch = (direction: BatchDirection) => {
    if (direction === "next" && !nextNear) return null;
    const label = direction === "prev" ? "previous" : "next";
    return pending[direction] ? (
      <div aria-busy="true" data-reader-loading={direction}>
        <BatchSkeleton verseLayout={verseLayout} show={prefs.show} />
      </div>
    ) : errors[direction] ? (
      <div className="grid justify-items-start gap-2 pb-4" data-reader-load-error={direction}>
        <StatusNotice tone="error">Could not load the {label} chapter.</StatusNotice>
        <button type="button" className={toolbarButton} onClick={() => void load(direction, true)}>Retry {label} chapter</button>
      </div>
    ) : null;
  };

  const activeChapter = chapters.find(chapter => visibleNumber?.slug === chapter.slug && visibleNumber.chapter === chapter.chapter) ?? initial;
  const activeKey = `${activeChapter.slug}:${activeChapter.chapter}`;
  const activeFirst = activeChapter.slug===initial.slug && activeChapter.chapter===initial.chapter;
  // Current chapter server props are refreshed after a translation save/base
  // selection; the continuous-reader list intentionally retains its scroll state.
  const activeOptionsChapter=activeFirst?initial:activeChapter;
  const activeDisplayChapters = numbering === "english" && resolvesEnglishNumbering(activeChapter.osis)
    ? [...new Set(activeChapter.verses.flatMap(verse => displayedVerseAddresses(numbering,activeChapter.osis,{chapter:activeChapter.chapter,verse:verse.number}).map(address=>address.chapter)))]
    : [activeChapter.chapter];
  const activeFirstDisplay = activeDisplayChapters[0] ?? activeChapter.chapter;
  const activeDisplay = visibleNumber?.slug===activeChapter.slug && visibleNumber.chapter===activeChapter.chapter ? visibleNumber.display : activeFirstDisplay;
  const activeUnit = activeChapter.chapterLabel && activeChapter.chapterLabel !== "Chapter" ? `${activeChapter.chapterLabel} ` : "";
  const activeLabel = `${readerBookName(naming,activeChapter.slug,activeChapter.title)} ${activeUnit}${activeDisplayChapters.length>1 ? `${activeFirstDisplay}–${activeDisplayChapters.at(-1)}` : activeFirstDisplay}`;
  const activeArticleActions = activeFirst ? hasIntroductions : Boolean(adjacent[activeKey]?.introductionPanel);

  return (
    <WordStudy project={project} naming={naming} numbering={numbering}>
      <div ref={rootRef} data-reader-content data-reader-layout={sideBySide ? "parallel" : "stacked"} className={`mx-auto flex w-full flex-1 flex-col px-4 pb-16 pt-4 md:px-6 [overflow-anchor:none] ${shell}`}>
        <p className="sr-only" role="status">
          {pending.prev && nextLoadingInView ? "Loading adjacent chapters."
            : pending.prev ? "Loading the previous chapter." : nextLoadingInView ? "Loading the next chapter." : ""}
        </p>
        <StickyChapterHeader chapter={activeOptionsChapter} heading="h1" chapters={pickerChapters} naming={naming} numbering={numbering} project={project} active displayChapter={activeDisplay} displayLabel={String(activeDisplay)} actions={<>{activeArticleActions && <ChapterArticleActions chapter={activeKey} label={activeLabel}/>}<ViewMenu/></>}/>
        {notice ? <p className="mb-6 text-sm text-fg-secondary">{notice}</p> : null}

        {batch("prev")}
        <div ref={topRef} className="h-px" aria-hidden />
        {chapters.map((chapter) => {
          const first=chapter.slug===initial.slug&&chapter.chapter===initial.chapter;
          const key=`${chapter.slug}:${chapter.chapter}`;
          const extra=adjacent[key];
          const alternate = numbering === "english" && resolvesEnglishNumbering(chapter.osis);
          const displayChapters = alternate ? [...new Set(chapter.verses.flatMap(verse =>
            displayedVerseAddresses(numbering, chapter.osis, {chapter: chapter.chapter, verse: verse.number}).map(address => address.chapter),
          ))] : [chapter.chapter];
          const firstDisplayChapter = displayChapters[0] ?? chapter.chapter;
          const unit = chapter.chapterLabel && chapter.chapterLabel !== "Chapter" ? `${chapter.chapterLabel} ` : "";
          const chapterLabel = `${readerBookName(naming, chapter.slug, chapter.title)} ${unit}${displayChapters.length > 1 ? `${firstDisplayChapter}–${displayChapters.at(-1)}` : firstDisplayChapter}`;
          const showArticleActions = first ? hasIntroductions : Boolean(extra?.introductionPanel);
          // The directly opened first chapter already has its title in the
          // persistent row. All later or prepended chapters expose the full
          // in-flow title, even when they are not yet the active chapter.
          const hideHeading = first && chapter === chapters[0];
          return (
          <OriginalSourceScope key={`${chapter.slug}-${chapter.chapter}`} book={chapter.slug} project={project} choices={chapter.publicOriginalChoices}>
          <PersonalReadingScope enabled={personalMarks&&!project} chapter={chapter}><section
            data-reader-chapter
            data-reader-key={key}
            data-slug={chapter.slug}
            data-chapter={chapter.chapter}
            data-title={readerBookName(naming, chapter.slug, chapter.title)}
            data-initial-display-chapter={firstDisplayChapter}
            className="pb-10"
          >
            <h2 data-reader-chapter-heading data-reader-heading-hidden={hideHeading?"true":undefined} className={hideHeading?"sr-only":"min-w-0 break-words font-display text-xl font-semibold leading-tight tracking-tight text-fg-primary"}>{chapterLabel}</h2>
            <header data-reader-chapter-intro id={showArticleActions ? `introductions-${chapter.slug}-${chapter.chapter}` : undefined}
              className={`mb-4 ${hideHeading?"mt-3":"mt-1"} scroll-mt-[calc(var(--site-header-height,7.5625rem)+4.5rem)] md:scroll-mt-[calc(var(--site-header-height,4.3125rem)+4.5rem)]`}>
              {(chapter.showWorkTitle ?? chapter.chapter === 1) && <p className="text-xs font-semibold tracking-[0.12em] uppercase text-fg-secondary">{chapter.work === "tanakh" || (!chapter.work && chapter.languageCode === "hbo") ? hebrewBibleName(naming) : chapter.workTitle}</p>}
              {!project && first && <div className={`${pageTitleRowClass} justify-end`}><PublicChapterLinks chapter={chapter} naming={naming} /></div>}
              {alternate && <p className="mt-1 text-xs text-fg-secondary">{verseNumberingName(numbering)}</p>}
              {prefs.show!=="translation"&&<OriginalSourceLabel/>}
              {chapter.work === "quran" && <QuranAttribution license="CC BY-SA 4.0 (Corpus Coranicum Cairo 1924 Arabic); CC BY-ND 4.0 (ClearQuran)" notice={chapter.sourceAttribution ?? "Sources and licenses: Corpus Coranicum and ClearQuran."}/>}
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
                const scriptClass = scriptureScriptClass(chapter.languageCode, chapter.direction);
                const originalLang = scriptureHtmlLang(chapter.languageCode);
                const studyLang = wordStudyLang(chapter.languageCode);
                const coverageRow=(first?coverage:extra?.coverage)?.[verse.osisId];
                const override=coverageRow?localCoverage[coverageRow.verseId]:undefined;
                const edited=override&&override.snapshot===coverageRow?override.edited:coverageRow?.edited??false;
                return (
                  <div key={verse.osisId} data-numbered-chapter={displayedChapter} data-reading-verse={verse.number}>
                    {(first?verseStart:extra?.verseStart)?.[verse.osisId]}
                    <VerseCard resumeAnchor={readerPositionAnchor(chapter.slug, chapter.chapter, verse.number)} passage={{ id: verse.osisId, book: chapter.slug, chapter: chapter.chapter, verse: verse.number, title: readerBookName(naming, chapter.slug, chapter.title), translationEditing: chapter.translationEditing }} displayLabel={displayLabel} readingMarksAction={personalMarks&&!project?<PersonalMarkAction chapter={chapter} verse={verse} label={displayLabel??String(verse.number)} permalink={verse.number>0?`${publicPassageHref(chapter.slug,chapter.chapter)}/${verse.number}`:undefined}/>:undefined} marked={marked} coverage={project?prefs.coverage:undefined} commentaryCount={coverageRow?.commentaryCount} translated={edited} attention={project?coverageRow?.attention:undefined} permalink={!project && (verse.original.trim() || verse.translation.trim()) ? `${publicPassageHref(chapter.slug, chapter.chapter)}/${verse.number}` : undefined}>
                      {verse.parashah && <p className="mb-2 text-xs tracking-wide text-fg-secondary">Parashah · {verse.parashah}</p>}
                      <div className={`min-w-0 ${verseLayout}`}>
                        {showOriginal && <OriginalSourceVerse texts={verse.publicOriginalTexts}>{verse.omittedInBase ? (
                          <p className="text-sm text-fg-secondary">Not in the base critical edition.</p>
                        ) : (
                          studyLang ? (
                            <OriginalWords
                              osisId={verse.osisId}
                              book={chapter.slug}
                              sourceLang={chapter.languageCode}
                              project={project}
                              original={verse.original}
                              dir={chapter.direction}
                              lang={studyLang}
                              className={scriptClass}
                            />
                          ) : (
                            <p lang={originalLang} dir={chapter.direction} className={scriptClass}><PersonalMarkedText osis={verse.osisId} layer="original" body={verse.original}/></p>
                          )
                        )}</OriginalSourceVerse>}
                        {showEnglish && ((first?english:extra?.english)?.[verse.osisId] ?? <PublicVerseTranslation book={chapter.slug} osis={verse.osisId} project={project} alternatives={verse.publicTranslationTexts} choices={chapter.publicTranslationChoices}>
                          <p lang="en" className="scripture-en"><PersonalMarkedText osis={verse.osisId} layer="translation" body={verse.translation}/></p>
                        </PublicVerseTranslation>)}
                      </div>
                    </VerseCard>
                  </div>
                );
              })}
            </div>
            {first && study}
          </section></PersonalReadingScope>
          </OriginalSourceScope>
          );
        })}
        <div ref={bottomRef} className="h-px" aria-hidden />
        {batch("next")}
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
          <p>
            Book of Mormon: 1830 Palmyra and 1920 editions, U.S. public domain. Digitized by BYU OpenScripture,
            WordCruncher and BYU Office of Digital Humanities, CC BY 4.0.
          </p>
        </footer>
      </div>
    </WordStudy>
  );
}

function BatchSkeleton({ verseLayout, show }: { verseLayout: string; show: "both" | "original" | "translation" }) {
  return (
    <div aria-hidden="true" className="mb-10">
      <Skeleton className="mb-4 h-9 w-48 max-w-full" />
      {[0, 1, 2].map(index => (
        <div key={index} className="relative py-4 ps-14" data-reader-skeleton-verse>
          <Skeleton className="absolute start-1 top-5 h-3 w-4" />
          <div className={`min-w-0 ${verseLayout}`}>
            {show !== "translation" && <Skeleton className="h-7 w-full max-w-[34rem] justify-self-end" />}
            {show !== "original" && <Skeleton className={`h-5 ${index === 1 ? "w-3/4" : "w-5/6"}`} />}
          </div>
        </div>
      ))}
    </div>
  );
}
