"use client";

import {paintHighlightText,useVerifiedReadingHighlights} from "./personal-reading-marks";

import Link from "next/link";
import {strongIdsForLanguage,strongConcordanceHref} from "@/lib/strongs-lookup";
import type { ReaderNaming } from "@/lib/reader-names";
import type { VerseNumbering } from "@/lib/verse-numbering";
import { WordStudyTabs } from "@/app/components/word-study-tabs";
import { StatusNotice } from "@/app/components/status-notice";

import { X } from "lucide-react";
import {
  Fragment,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { Skeleton } from "@/app/components/skeleton";
import { useOverlayScroll } from "@/app/components/use-overlay-scroll";
import { useReaderPrefs } from "@/app/components/use-reader-prefs";
import { displayHebrew, isParagraphSign } from "@/lib/hebrew-display";
import { tokenHasEntry, type LexiconToken } from "@/lib/lexicon-types";
import {alignInterlinear,interlinearEligible} from "@/lib/interlinear";
import {useInterlinear} from "@/app/components/use-interlinear";
import { renderedWords } from "@/lib/rendered-words";
import { formatAffix, grammarLine, studyAffixes, type CardSource } from "@/lib/word-study-card";
import { segmentSurface, type DisplaySegment } from "@/lib/transliterate";
import {
  isTap,
  pointerVelocity,
  resolveSheetDetent,
  sheetLayout,
  type SheetDetent,
} from "@/lib/sheet-motion";

type Lang = "he" | "grc";

type ActiveWord = {
  osisId: string;
  position: number;
  surface: string;
  lang: Lang;
  rect: DOMRect;
  focusCard?: boolean;
};

type WordStudyApi = {
  active: ActiveWord | null;
  sheet: boolean;
  project?: string;
  naming?: ReaderNaming;
  numbering?: VerseNumbering;
  open: (word: ActiveWord, trigger: HTMLElement) => void;
  close: () => void;
  scheduleClose: () => void;
  cancelClose: () => void;
  restoringFocus: () => boolean;
  interacting: () => boolean;
};

const WordStudyContext = createContext<WordStudyApi | null>(null);

const resolvedTokens = new Map<string, LexiconToken[]>();
const pendingTokens = new Map<string, Promise<LexiconToken[]>>();

function loadTokens(osisId: string): Promise<LexiconToken[]> {
  const ready = resolvedTokens.get(osisId);
  if (ready) return Promise.resolve(ready);
  const pending = pendingTokens.get(osisId);
  if (pending) return pending;
  const request = fetch(`/api/read/tokens/${encodeURIComponent(osisId)}`)
    .then(async (response) => {
      if (!response.ok) throw new Error("Could not load lexicon entries.");
      const body = (await response.json()) as { tokens?: LexiconToken[] };
      const tokens = body.tokens ?? [];
      if(resolvedTokens.size>=200)resolvedTokens.delete(resolvedTokens.keys().next().value!);
      resolvedTokens.set(osisId, tokens);
      return tokens;
    })
    .finally(() => {
      pendingTokens.delete(osisId);
    });
  pendingTokens.set(osisId, request);
  return request;
}

const waitingGlosses:{osisId:string;signal:AbortSignal;resolve:(tokens:LexiconToken[])=>void;reject:(error:unknown)=>void}[]=[];
let activeGlosses=0;
function drainGlosses(){
 while(activeGlosses<4&&waitingGlosses.length){
  const request=waitingGlosses.shift()!;
  if(request.signal.aborted){request.resolve([]);continue;}
  activeGlosses++;
  void loadTokens(request.osisId).then(request.resolve,request.reject).finally(()=>{activeGlosses--;drainGlosses();});
 }
}
function queueGlosses(osisId:string,signal:AbortSignal):Promise<LexiconToken[]>{
 const cached=resolvedTokens.get(osisId);if(cached)return Promise.resolve(cached);
 if(waitingGlosses.length>=24||signal.aborted)return Promise.resolve([]);
 return new Promise((resolve,reject)=>{waitingGlosses.push({osisId,signal,resolve,reject});drainGlosses();});
}

function useSheetMode(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const queries = [window.matchMedia("(max-width: 767px)"), window.matchMedia("(pointer: coarse)")];
      for (const query of queries) query.addEventListener("change", onChange);
      return () => {
        for (const query of queries) query.removeEventListener("change", onChange);
      };
    },
    () => window.matchMedia("(max-width: 767px)").matches || window.matchMedia("(pointer: coarse)").matches,
    () => true,
  );
}

function finePointer(): boolean {
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

export function WordStudy({ children, project, naming, numbering }: { children: ReactNode; project?: string; naming?: ReaderNaming; numbering?: VerseNumbering }) {
  const [active, setActive] = useState<ActiveWord | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const closeTimer = useRef<number | null>(null);
  const sheet = useSheetMode();
  const triggerRef = useRef<HTMLElement | null>(null);
  const restoringFocus = useRef(false);

  const cancelClose = useCallback(() => {
    if (closeTimer.current != null) window.clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }, []);

  const close = useCallback(() => {
    cancelClose();
    setActive(null);
  }, [cancelClose]);

  // A focused control owns the desktop card. Closing a top-layer select or
  // shrinking loading/results can expose a word beneath a stationary pointer.
  // Only an explicit click or keyboard focus may change the word in that state.
  const interacting = useCallback(() => !!popoverRef.current?.contains(document.activeElement), []);
  const scheduleClose = useCallback(() => {
    cancelClose();
    if (interacting()) return;
    closeTimer.current = window.setTimeout(() => {
      if (!interacting()) setActive(null);
    }, 220);
  }, [cancelClose, interacting]);

  useEffect(() => {
    if (active) return;
    const trigger = triggerRef.current;
    triggerRef.current = null;
    if (!trigger?.isConnected || document.activeElement !== document.body) return;
    restoringFocus.current = true;
    try {
      trigger.focus({ preventScroll: true });
    } finally {
      restoringFocus.current = false;
    }
  }, [active]);

  useEffect(() => {
    if (!active) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    document.addEventListener("keydown", onKey);
    if (!sheet) {
      function onPointerDown(event: PointerEvent) {
        const target = event.target;
        if (!(target instanceof Element)) return;
        if (target.closest("[data-word-study], [data-word-popover]")) return;
        close();
      }
      document.addEventListener("pointerdown", onPointerDown);
      return () => {
        document.removeEventListener("keydown", onKey);
        document.removeEventListener("pointerdown", onPointerDown);
      };
    }

    let outsidePointer: number | null = null;
    let startX = 0;
    let startY = 0;
    let distance = 0;
    function onPointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Element) || !event.isPrimary || event.button !== 0) return;
      outsidePointer = null;
      if (target.closest("[data-word-study], [data-word-popover]")) return;
      outsidePointer = event.pointerId;
      distance = 0;
      startX = event.clientX;
      startY = event.clientY;
    }
    function onPointerMove(event: PointerEvent) {
      if (event.pointerId !== outsidePointer) return;
      distance = Math.max(distance, Math.hypot(event.clientX - startX, event.clientY - startY));
    }
    function onPointerUp(event: PointerEvent) {
      if (event.pointerId !== outsidePointer) return;
      outsidePointer = null;
      if (isTap(distance)) close();
    }
    function onPointerCancel(event: PointerEvent) {
      if (event.pointerId === outsidePointer) outsidePointer = null;
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("pointermove", onPointerMove);
    document.addEventListener("pointerup", onPointerUp);
    document.addEventListener("pointercancel", onPointerCancel);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerup", onPointerUp);
      document.removeEventListener("pointercancel", onPointerCancel);
    };
  }, [active, close, sheet]);

  useEffect(() => {
    if (!active || sheet) return;
    const onScroll = () => close();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [active, sheet, close]);

  useEffect(() => () => cancelClose(), [cancelClose]);

  const api: WordStudyApi = {
    active, sheet,
    project, naming, numbering,
    open: (word, trigger) => {
      triggerRef.current = trigger;
      setActive(word);
    },
    close,
    scheduleClose,
    cancelClose,
    restoringFocus: () => restoringFocus.current,
    interacting,
  };

  return (
    <WordStudyContext.Provider value={api}>
      {children}
      {active ? <WordPopover key={`${active.osisId}:${active.position}`} word={active} sheet={sheet} popoverRef={popoverRef} /> : null}
    </WordStudyContext.Provider>
  );
}

function useWordStudy(): WordStudyApi {
  const api = useContext(WordStudyContext);
  if (!api) throw new Error("Original words are outside the reader");
  return api;
}

export function OriginalWords({
  osisId,
  original,
  book,
  sourceLang,
  project,
  dir,
  lang,
  className,
}: {
  osisId: string;
  original: string;
  book?:string;
  sourceLang?:string;
  project?:string;
  dir: "rtl" | "ltr";
  lang: Lang;
  className: string;
}) {
  const words = renderedWords(original);
  const marks=useVerifiedReadingHighlights(osisId,"original",original);
  const wordOffsets=Array.from(original.matchAll(/\S+/g),m=>m.index);
  const prefs = useReaderPrefs();
  const choice=useInterlinear(project,book??"");
  const visible=choice&&interlinearEligible(sourceLang??lang);
  const ref=useRef<HTMLParagraphElement>(null);
  const [glosses,setGlosses]=useState<{osisId:string;tokens:LexiconToken[]}|null>(null);
  useEffect(()=>{
   if(!visible||!ref.current)return;
   const root=ref.current;let controller:AbortController|null=null,finished=false;
   const begin=()=>{
    if(controller||finished)return;
    controller=new AbortController();const signal=controller.signal;
    void queueGlosses(osisId,signal).then(tokens=>{
      if(!signal.aborted){finished=true;setGlosses({osisId,tokens});}
    },()=>{if(!signal.aborted)finished=true;});
   };
   const observer=typeof IntersectionObserver==="undefined"?null:new IntersectionObserver(entries=>{
    if(entries.some(entry=>entry.isIntersecting))begin();
    else if(controller&&!finished){controller.abort();controller=null;}
   },{rootMargin:"180px 0px"});
   if(observer)observer.observe(root);else begin();
   return ()=>{observer?.disconnect();controller?.abort();};
  },[visible,osisId]);
  const aligned=visible&&glosses?.osisId===osisId?alignInterlinear(original,glosses.tokens):null;
  const showGloss=!!aligned?.some(item=>item.gloss);
  return (
    <p ref={ref} dir={dir} lang={lang} data-interlinear={showGloss?"on":undefined} className={className}>
      {keepSigns(lang === "he" ? words : [], words.map((word, position) => {
        const stripped = lang === "he" ? displayHebrew(word, prefs) : word;
        const sourceOffset=wordOffsets[position]??-1;
        const shown=stripped.length>0?stripped:word;
        // If vowels/cantillation are hidden, don't paint mismatched offsets.
        const marked=sourceOffset>=0&&shown===word?paintHighlightText(shown,marks,sourceOffset):shown;
        return (
          <span key={position}>
            {position > 0 && !(lang === "he" && isParagraphSign(word)) ? " " : null}
            <span className={showGloss?"inline-flex max-w-full flex-col items-center align-top py-0.5":undefined}>
            <WordButton
              osisId={osisId}
              position={position}
              word={word}
              shown={shown}
              marked={marked}
              lang={lang}
            />
            {showGloss&&<span lang="en" dir="ltr" data-interlinear-gloss className="max-w-[14ch] break-words text-center font-sans text-xs font-normal leading-tight text-fg-secondary">{aligned?.[position].gloss??"—"}</span>}
            </span>
          </span>
        );
      }))}
    </p>
  );
}

/** Joins a paragraph sign to the word before it, so it never stands alone on a line. */
function keepSigns(words: readonly string[], shown: ReactElement[]): ReactElement[] {
  return shown.flatMap((node, index) => {
    if (index && isParagraphSign(words[index] ?? "")) return [];
    let end = index + 1;
    while (isParagraphSign(words[end] ?? "")) end += 1;
    return end === index + 1 ? [node] : [<Fragment key={index}>{index > 0 ? " " : null}<span className="whitespace-nowrap">{shown.slice(index, end).flatMap((part, at) => at ? ["\u00A0", part] : [part])}</span></Fragment>];
  });
}

function WordButton({
  osisId,
  position,
  word,
  shown,
  marked,
  lang,
}: {
  osisId: string;
  position: number;
  word: string;
  shown: string;
  marked?: React.ReactNode;
  lang: Lang;
}) {
  const study = useWordStudy();
  const ref = useRef<HTMLButtonElement>(null);
  const selected = study.active?.osisId === osisId && study.active.position === position;

  function openFrom(element: HTMLElement, focusCard = false) {
    study.cancelClose();
    study.open({
      osisId,
      position,
      surface: word,
      lang,
      rect: element.getBoundingClientRect(),
      focusCard,
    }, element);
  }

  return (
    <button
      ref={ref}
      type="button"
      data-word-study
      lang={lang}
      aria-expanded={selected}
      aria-controls={selected ? "word-study-popover" : undefined}
      className={`inline cursor-pointer border-0 p-0 text-inherit font-[inherit] text-[length:inherit] leading-[inherit] touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring ${selected ? "rounded-sm bg-highlight-selection" : "bg-transparent"}`}
      onPointerEnter={(event) => {
        if (study.sheet || event.pointerType !== "mouse" || !finePointer()) return;
        if (study.interacting()) { study.cancelClose(); return; }
        openFrom(event.currentTarget);
      }}
      onPointerLeave={(event) => {
        if (study.sheet || event.pointerType !== "mouse" || !finePointer()) return;
        study.scheduleClose();
      }}
      onClick={event => {
        const element = ref.current;
        if (!element) return;
        if (event.detail === 0 || (!study.sheet && finePointer())) {
          openFrom(element, event.detail === 0);
          return;
        }
        if (selected) study.close();
        else openFrom(element);
      }}
      onFocus={(event) => {
        if (study.sheet || study.restoringFocus() || !event.currentTarget.matches(":focus-visible")) return;
        openFrom(event.currentTarget);
      }}
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (!(next instanceof Element)) return;
        if (next.closest("[data-word-study], [data-word-popover]")) return;
        study.close();
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          openFrom(event.currentTarget, true);
          return;
        }
        if (event.key !== "Escape") return;
        event.preventDefault();
        study.close();
      }}
    >
      {/* The span follows vowel and cantillation settings. The popover keeps `word`. */}
      <span>{marked??shown}</span>
    </button>
  );
}

function cardSource(lang: Lang, token: LexiconToken): CardSource {
  return {
    lang,
    morphCode: token.morphCode,
    partOfSpeech: token.partOfSpeech,
    tenseOrStem: token.tenseOrStem,
    person: token.person,
    gender: token.gender,
    number: token.number,
    prefixes: token.prefixes,
    suffixes: token.suffixes,
  };
}

function StudyCard({
  word,
  token,
  status,
  onRetry,
  close,
  section = "all",
}: {
  onRetry?: () => void;
  word: ActiveWord;
  token: LexiconToken | null;
  status: "loading" | "ready" | "error";
  close?: ReactNode;
  section?: "all" | "header" | "details";
}) {
  const source = token ? cardSource(word.lang, token) : null;
  const grammar = source ? grammarLine(source) : null;
  const affixes = source ? studyAffixes(source) : [];
  const script = { lang: word.lang, dir: word.lang === "he" ? ("rtl" as const) : ("ltr" as const) };
  const segments = segmentSurface(word.surface, token?.prefixes ?? null, token?.suffixes ?? null, word.lang);
  const showHeader = section !== "details";
  const showDetails = section !== "header";
  const references = token && (token.lemma || token.root || token.lexiconId);
  const strongIds=strongIdsForLanguage(token?.lexiconId,word.lang);

  return (
    <div className="flex min-w-0 flex-col gap-1 break-words">
      {showHeader ? (
        <>
          <div className="flex items-start justify-between gap-2">
            <p {...script} className={`min-w-0 text-[22px] font-normal leading-normal ${word.lang === "he" ? "font-hebrew" : "font-greek"}`}>
              <SegmentedText segments={segments} />
            </p>
            {close}
          </div>
        </>
      ) : null}
      {showDetails ? (
        <>
          {status === "loading" ? <EntrySkeleton /> : null}
          {status === "error" ? <StatusNotice tone="error" retry={onRetry}>The lexicon entry could not be loaded.</StatusNotice> : null}
          {status === "ready" && !tokenHasEntry(token) ? (
            <p className="pt-2 text-[13px] leading-snug text-fg-secondary">No lexicon entry for this word.</p>
          ) : null}
          {status !== "loading" ? (
            <>
              {/* A field the lexicon does not have is left out, heading and all. */}
              {segments.some(segment => segment.transliteration.length > 0) && <CardSection title="Pronunciation">
                <SegmentedTransliteration segments={segments} />
              </CardSection>}
              {(grammar || affixes.length > 0) && <CardSection title="Structure">
                {grammar ? <p>{grammar}</p> : null}
                {affixes.map((affix) => (
                  <p key={`${affix.role}-${affix.form}-${affix.description}`}>
                    {formatAffix(affix.role, affix.form, affix.description)}
                  </p>
                ))}
              </CardSection>}
              {token?.gloss && <CardSection title="Gloss"><p>{token.gloss}</p></CardSection>}
              {references && <CardSection title="Lexicon IDs">
                  <ul className="space-y-1 text-fg-secondary">
                    {token.lemma ? <li>Lemma: <bdi lang={word.lang} dir={script.dir}>{token.lemma}</bdi></li> : null}
                    {token.root ? <li>Root: <bdi lang={word.lang} dir={script.dir}>{token.root}</bdi></li> : null}
                    {token.lexiconId ? <li>{strongIds.length ? <>Strong’s: {strongIds.map(id=><Link key={id} href={strongConcordanceHref(id)!} prefetch={false} className="inline-flex min-h-11 items-center rounded-lg px-1 text-md-primary underline focus-visible:outline-2 focus-visible:outline-focus-ring">{id}</Link>)}</> : <>Lexicon: {token.lexiconId}</>}</li> : null}
                  </ul>
              </CardSection>}
            </>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function CardSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-2 space-y-1 border-t border-border-subtle pt-2 text-[13px] leading-snug">
      <h3 className="font-semibold text-fg-primary">{title}</h3>
      {children}
    </section>
  );
}

function SegmentedText({ segments }: { segments: DisplaySegment[] }) {
  return segments.map((segment, index) =>
    <span key={index} data-word-segment={segment.role} className={segment.role === "stem" ? "font-normal text-fg-primary" : "font-normal text-fg-word-affix"}>{segment.text}</span>,
  );
}

function SegmentedTransliteration({ segments }: { segments: DisplaySegment[] }) {
  const parts = segments.filter((segment) => segment.transliteration.length > 0);
  return (
    <p dir="ltr" className="text-[13px] leading-snug text-fg-secondary">
      {parts.map((segment, index) => (
        <span key={index}>
          {index > 0 ? "-" : null}
          <span data-word-pronunciation-segment={segment.role} className={segment.role === "stem" ? (parts.length > 1 ? "font-semibold text-fg-primary" : "font-normal text-fg-primary") : "font-normal text-fg-word-affix"}>{segment.transliteration}</span>
        </span>
      ))}
    </p>
  );
}

function WordSheet({
  word,
  status,
  onRetry,
  token,
}: {
  onRetry: () => void;
  word: ActiveWord;
  status: "loading" | "ready" | "error";
  token: LexiconToken | null;
}) {
  const study = useWordStudy();
  const sheetRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [detent, setDetent] = useState<"medium" | "full">("medium");
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [closing, setClosing] = useState(false);
  const [viewport, setViewport] = useState(() => ({
    height: window.innerHeight,
    safeTop: 0,
  }));
  const [contentHeight, setContentHeight] = useState<number | null>(null);
  const detentRef = useRef(detent);
  useEffect(() => {
    detentRef.current = detent;
  }, [detent]);
  useOverlayScroll(scrollerRef);

  useEffect(() => {
    sheetRef.current?.focus();
  }, []);

  useLayoutEffect(() => {
    function readSafeTop() {
      const probe = document.createElement("div");
      probe.style.cssText =
        "position:fixed;top:0;padding-top:env(safe-area-inset-top);visibility:hidden;pointer-events:none;";
      document.body.appendChild(probe);
      const value = Number.parseFloat(window.getComputedStyle(probe).paddingTop) || 0;
      probe.remove();
      return value;
    }
    function measure() {
      setViewport({ height: window.innerHeight, safeTop: readSafeTop() });
      setContentHeight(scrollerRef.current ? scrollerRef.current.scrollHeight : null);
    }
    measure();
    const observer = new ResizeObserver(measure);
    const content = scrollerRef.current?.firstElementChild;
    if (content) observer.observe(content);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [status, word.surface, word.position, word.osisId]);

  const closeStudy = study.close;
  const requestClose = useCallback(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      closeStudy();
      return;
    }
    setDragging(false);
    setDragY(0);
    setClosing(true);
  }, [closeStudy]);

  const layout = sheetLayout(viewport.height, viewport.safeTop, contentHeight);
  const resting = detent === "full" ? 0 : layout.mediumOffset;
  const translate = closing ? layout.full + 32 : Math.max(-28, resting + (dragging ? dragY : 0));

  const finishDrag = useCallback(
    (deltaY: number, samples: Array<{ y: number; t: number }>) => {
      setDragging(false);
      setDragY(0);
      const next: SheetDetent = resolveSheetDetent(detentRef.current, deltaY, pointerVelocity(samples));
      if (next === "closed") requestClose();
      else setDetent(next);
    },
    [requestClose],
  );

  function onHandlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (closing || !event.isPrimary || event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest("button")) return;
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    handle.dataset.dragging = "true";
    setDragging(true);
    setDragY(0);
    const samples = [{ y: event.clientY, t: event.timeStamp }];
    function onMove(move: PointerEvent) {
      if (move.pointerId !== event.pointerId) return;
      samples.push({ y: move.clientY, t: move.timeStamp });
      if (samples.length > 6) samples.shift();
      setDragY(move.clientY - event.clientY);
    }
    function onUp(end: PointerEvent) {
      if (end.pointerId !== event.pointerId) return;
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onUp);
      handle.removeEventListener("pointercancel", onUp);
      delete handle.dataset.dragging;
      if (end.type === "pointercancel") {
        setDragging(false);
        setDragY(0);
        return;
      }
      const last = samples[samples.length - 1];
      finishDrag((last?.y ?? end.clientY) - event.clientY, samples);
    }
    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onUp);
    handle.addEventListener("pointercancel", onUp);
  }

  useEffect(() => {
    const node = scrollerRef.current;
    if (!node) return;
    const scroller = node;
    let startY = 0;
    let activePointer: number | null = null;
    let pulling = false;
    let samples: Array<{ y: number; t: number }> = [];
    function onDown(event: PointerEvent) {
      if (!event.isPrimary || event.button !== 0 || scroller.scrollTop > 0 || activePointer !== null) return;
      if (event.target instanceof Element && event.target.closest("button, a, input, select, textarea, [role=tab]")) return;
      activePointer = event.pointerId;
      startY = event.clientY;
      pulling = false;
      samples = [{ y: event.clientY, t: event.timeStamp }];
    }
    function onMove(event: PointerEvent) {
      if (event.pointerId !== activePointer || (scroller.scrollTop > 0 && !pulling)) return;
      const delta = event.clientY - startY;
      if (!pulling) {
        if (delta < 8) return;
        pulling = true;
        scroller.setPointerCapture(event.pointerId);
        setDragging(true);
      }
      if (event.cancelable) event.preventDefault();
      samples.push({ y: event.clientY, t: event.timeStamp });
      if (samples.length > 6) samples.shift();
      setDragY(delta);
    }
    function onUp(event: PointerEvent) {
      if (event.pointerId !== activePointer) return;
      activePointer = null;
      if (!pulling) return;
      const last = samples[samples.length - 1];
      pulling = false;
      finishDrag((last?.y ?? startY) - startY, samples);
    }
    function onCancel(event: PointerEvent) {
      if (event.pointerId !== activePointer) return;
      activePointer = null;
      if (!pulling) return;
      pulling = false;
      setDragging(false);
      setDragY(0);
    }
    scroller.addEventListener("pointerdown", onDown);
    scroller.addEventListener("pointermove", onMove);
    // Mouse release can occur outside the scroller before capture begins.
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    return () => {
      scroller.removeEventListener("pointerdown", onDown);
      scroller.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
    };
  }, [finishDrag, status, word.osisId, word.position]);

  return (
    <>
      {detent === "full" && !closing ? (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-scrim/40"
          aria-label="Close lexicon"
          onClick={requestClose}
        />
      ) : null}
      <div
        ref={sheetRef}
        id="word-study-popover"
        role="dialog"
        aria-modal={detent === "full"}
        aria-label={`Lexicon entry for ${word.surface}`}
        data-word-popover
        data-sheet-detent={closing ? "closed" : detent}
        tabIndex={-1}
        className="fixed inset-x-0 z-40 flex flex-col rounded-t-[1.75rem] bg-md-dialog text-sm text-fg-primary shadow-lg outline-none"
        style={{
          top: layout.topInset,
          bottom: 0,
          transform: `translateY(${translate}px)`,
          transition: dragging ? "none" : "transform 340ms cubic-bezier(0.32, 0.72, 0, 1)",
          paddingBottom: "env(safe-area-inset-bottom)",
        }}
        onTransitionEnd={(event) => {
          if (event.target === event.currentTarget && event.propertyName === "transform" && closing) study.close();
        }}
      >
        <div data-sheet-handle className="relative shrink-0 touch-none px-4 pt-2" onPointerDown={onHandlePointerDown}>
          <div className="mx-auto mb-2 h-[5px] w-9 rounded-full bg-fg-secondary" aria-hidden />
          <StudyCard
            word={word}
            token={token}
            status={status}
            section="header"
            close={
              <button
                type="button"
                className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-fg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                aria-label="Close"
                onPointerDown={(event) => event.stopPropagation()}
                onClick={requestClose}
              >
                <X className="size-4" aria-hidden />
              </button>
            }
          />
        </div>
        {/* At half height the sheet hangs below the screen. Room for that part lets the last lines scroll into view. */}
        <div ref={scrollerRef} className="dx-scroll min-h-0 flex-1 overflow-auto overscroll-contain px-4 pt-1" style={{ paddingBottom: resting + 16 }}>
          <WordStudyTabs osis={word.osisId} position={word.position} project={study.project} naming={study.naming} numbering={study.numbering} onFollow={study.close}
            info={<StudyCard word={word} token={token} status={status} onRetry={onRetry} section="details" />} />
        </div>
      </div>
    </>
  );
}

function WordPopover({
  word,
  sheet,
  popoverRef,
}: {
  word: ActiveWord;
  sheet: boolean;
  popoverRef: RefObject<HTMLDivElement | null>;
}) {
  const study = useWordStudy();
  const cached = resolvedTokens.get(word.osisId) ?? null;
  const [status, setStatus] = useState<"loading" | "ready" | "error">(cached ? "ready" : "loading");
  const [tokens, setTokens] = useState<LexiconToken[] | null>(cached), [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (resolvedTokens.has(word.osisId)) return;
    let cancelled = false;
    loadTokens(word.osisId).then(
      (rows) => {
        if (cancelled) return;
        setTokens(rows);
        setStatus("ready");
      },
      () => {
        if (!cancelled) setStatus("error");
      },
    );
    return () => {
      cancelled = true;
    };
  }, [word.osisId, attempt]);
  const onRetry = () => { setStatus("loading"); setAttempt(value => value + 1); };

  const token = tokens?.find((item) => item.position === word.position) ?? null;
  const place = popoverStyle(word.rect, sheet);
  useOverlayScroll(popoverRef, !sheet);

  if (sheet) {
    return createPortal(
      <WordSheet word={word} status={status} onRetry={onRetry} token={token} />,
      document.body,
    );
  }

  const dialog = (
    <div
      ref={popoverRef}
      id="word-study-popover"
      role="dialog"
      aria-label={`Lexicon entry for ${word.surface}`}
      data-word-popover
      style={place.style}
      className="dx-scroll fixed z-40 max-h-80 w-[320px] max-w-[calc(100vw-16px)] overflow-auto rounded-[1.5rem] bg-md-dialog p-3 text-sm ring-1 ring-border-subtle text-fg-primary shadow-lg"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") study.cancelClose();
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse" && !event.currentTarget.contains(document.activeElement)) study.scheduleClose();
      }}
    >
      <StudyCard
        word={word}
        token={token}
        status={status}
        section="header"
        close={
          <button
            type="button"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
            aria-label="Close"
            onClick={() => study.close()}
          >
            <X className="size-4" aria-hidden />
          </button>
        }
      />
      <WordStudyTabs osis={word.osisId} position={word.position} project={study.project} naming={study.naming} numbering={study.numbering} onFollow={study.close} focus={word.focusCard}
        info={<StudyCard word={word} token={token} status={status} onRetry={onRetry} section="details" />} />

    </div>
  );

  return createPortal(dialog, document.body);
}

function EntrySkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-busy="true" aria-label="Loading lexicon entry">
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-2/3" />
    </div>
  );
}

function popoverStyle(rect: DOMRect, narrow: boolean): { style?: { top: number; left: number; maxHeight: number } } {
  if (narrow) return {};
  const width = 320;
  const margin = 8;
  const preferred = 320;
  const spaceBelow = window.innerHeight - rect.bottom - margin;
  const spaceAbove = rect.top - margin;
  const below = spaceBelow >= 160 || spaceBelow >= spaceAbove;
  const maxHeight = Math.max(120, Math.min(preferred, below ? spaceBelow : spaceAbove));
  const top = below ? rect.bottom + margin : Math.max(margin, rect.top - margin - maxHeight);
  const left = Math.min(Math.max(margin, rect.left), Math.max(margin, window.innerWidth - width - margin));
  return { style: { top, left, maxHeight } };
}
