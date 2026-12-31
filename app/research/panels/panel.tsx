"use client";

import { StatusLine } from "@/app/components/status-line";
import { ArrowRightLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type Dispatch, type RefObject } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { retryEditionTexts, useEditionTexts } from "@/app/components/edition-texts";
import { inputClass } from "@/app/components/form-field";
import { QuranAttribution } from "@/app/components/quran-section-reader";
import { SelectMenu } from "@/app/components/select-menu";
import { Skeleton } from "@/app/components/skeleton";
import { StatusNotice } from "@/app/components/status-notice";
import { useReaderPrefs } from "@/app/components/use-reader-prefs";
import { displayHebrew } from "@/lib/hebrew-display";
import { publicTranslationText } from "@/lib/public-translation-choice";
import type { ReaderChapter } from "@/lib/reader-types";
import { readerBookName, type ReaderNaming } from "@/lib/reader-names";
import type { ReaderSelection } from "@/app/projects/[slug]/commentary/[book]/[chapter]/studio-shell";
import { parseReference } from "@/lib/references";
import type { PanelEvent, PanelId, PanelLinks, PanelPlace } from "@/lib/research-panels";
import { scriptureHtmlLang, scriptureScriptClass } from "@/lib/scripture-display";

const chapters = new Map<string, ReaderChapter>(), requests = new Map<string, Promise<ReaderChapter>>();
/** Both panels often show one chapter, so they share its request. */
function load(key: string): Promise<ReaderChapter> {
  const open = requests.get(key) ?? fetch(`/api/read/${key}`).then(async response => {
    if (!response.ok) throw new Error(response.status === 404 ? "missing" : "failed");
    const chapter = await response.json() as ReaderChapter;
    chapters.set(key, chapter);
    return chapter;
  }).finally(() => requests.delete(key));
  requests.set(key, open);
  return open;
}
type Loaded = { key: string; chapter?: ReaderChapter; error?: "missing" | "failed" };

/** One chapter with its own passage box, text choice and scrolling. */
export function Panel({ id, place, follow, text, naming, links, otherSlug, handRef, send, onText, chosen, onVerse, fill = false }: {
  id: PanelId; place: PanelPlace; /** Move to `place`; false while the reader is the one scrolling here. */ follow: boolean; text: string; naming: ReaderNaming;
  links?: PanelLinks; otherSlug: string; handRef: RefObject<PanelId | null>; send: Dispatch<PanelEvent>; onText: (text: string) => void;
  /** The verse whose commentary is open. */ chosen?: string; onVerse?: (passage: ReaderSelection) => void; /** As tall as its place, not the page. */ fill?: boolean;
}) {
  const key = `${place.slug}/${place.chapter}`, side = id === "left" ? "First" : "Second";
  const [loaded, setLoaded] = useState<Loaded | null>(null), [attempt, setAttempt] = useState(0), [wrong, setWrong] = useState(false), [opened, setOpened] = useState(0);
  const box = useRef<HTMLDivElement>(null), shownRef = useRef(""), prefs = useReaderPrefs();
  useEffect(() => {
    if (chapters.has(key)) return;
    let left = false;
    load(key).then(chapter => { if (!left) setLoaded({ key, chapter }); }, (error: Error) => { if (!left) setLoaded({ key, error: error.message === "missing" ? "missing" : "failed" }); });
    return () => { left = true; };
  }, [key, attempt]);
  const current = loaded?.key === key ? loaded : null, chapter = current?.chapter ?? (current?.error ? undefined : chapters.get(key));
  const edition = chapter?.publicTranslationChoices?.find(choice => choice.slug === text);
  const mode = text === "original" || text === "both" || edition ? text : "translation";
  const fetched = useEditionTexts(place.slug, String(place.chapter), edition?.language ? edition.slug : null);

  useLayoutEffect(() => {
    const element = box.current;
    if (!element || !chapter) return;
    // Another text has other line lengths, so find the verse again.
    const shown = `${mode}/${typeof fetched}`, changed = shownRef.current !== shown;
    shownRef.current = shown;
    if (!follow && !changed) return;
    const verse = place.verse && place.verse > 1 ? element.querySelector<HTMLElement>(`[data-verse="${place.verse}"]`) : null;
    element.scrollTop = verse ? verse.offsetTop : 0;
  }, [chapter, follow, place.verse, mode, fetched]);

  function scrolled() {
    const element = box.current;
    if (!element || handRef.current !== id) return;
    const rows = [...element.querySelectorAll<HTMLElement>("[data-verse]")], top = rows.findLast(row => row.offsetTop <= element.scrollTop + 8) ?? rows[0];
    if (top) send({ type: "scroll", panel: id, place: { slug: place.slug, chapter: place.chapter, verse: Number(top.dataset.verse) } });
  }
  function open(input: string) {
    const ref = parseReference(input);
    setWrong(!ref);
    setOpened(value => value + 1);
    if (ref) { handRef.current = null; send({ type: "open", panel: id, place: { slug: ref.slug, chapter: ref.chapter ?? 1, verse: ref.verseStart, picked: ref.verseStart !== null } }); }
  }
  const step = (to: { slug: string; chapter: number } | null | undefined, label: string, Icon: typeof ChevronLeft) => <button type="button" disabled={!to} aria-label={`${label}, ${side.toLowerCase()} passage`} title={label} className={actionButtonClass("quiet", true)}
    onClick={() => { if (to) { handRef.current = null; setWrong(false); send({ type: "open", panel: id, place: { slug: to.slug, chapter: to.chapter, verse: null } }); } }}><Icon aria-hidden="true" className="size-5" /></button>;
  const name = (slug: string, title: string) => readerBookName(naming, slug, title), label = chapter ? `${name(chapter.slug, chapter.title)} ${chapter.chapter}` : "";
  const take = () => { handRef.current = id; };

  return <section aria-label={`${side} passage`} className={`flex min-w-0 flex-col gap-1 ${fill ? "h-full" : "rounded-3xl bg-md-surface-container p-1 sm:p-2"}`}>
    <div className="flex min-w-0 items-center sm:gap-1">
      {step(chapter?.prev, "Previous chapter", ChevronLeft)}
      <form className="min-w-0 flex-1" onSubmit={event => { event.preventDefault(); open(String(new FormData(event.currentTarget).get("passage") ?? "")); }}>
        <input key={`${key}${wrong ? "" : opened}`} name="passage" type="text" dir="auto" maxLength={100} autoComplete="off" spellCheck={false} enterKeyHint="go" aria-label={`${side} passage`} aria-invalid={wrong || undefined} defaultValue={label} className={`${inputClass} w-full px-2!`} onFocus={event => event.currentTarget.select()} />
      </form>
      {step(chapter?.next, "Next chapter", ChevronRight)}
      <div className="w-26 shrink-0"><SelectMenu quiet label={`${side} passage text`} fullWidth oneLine value={mode} onChange={onText}
        options={[{ value: "original", label: "Original" }, { value: "translation", label: "English" }, { value: "both", label: "Both" }, ...(chapter?.publicTranslationChoices ?? []).map(choice => ({ value: choice.slug, label: choice.title }))]} /></div>
    </div>
    {wrong && <StatusNotice tone="warning">Enter a passage, such as Genesis 1.</StatusNotice>}
    <div ref={box} tabIndex={0} role="group" aria-label={label || `${side} passage`} aria-busy={!chapter && !current?.error} onScroll={scrolled} onWheel={take} onPointerDown={take} onTouchStart={take} onKeyDown={take}
      className={`dx-scroll relative min-w-0 overflow-y-auto overscroll-contain rounded-2xl bg-surface focus-visible:outline-2 focus-visible:outline-focus-ring ${fill ? "min-h-0 flex-1" : "h-[max(13rem,calc((100dvh-22rem)/2))] md:h-[max(20rem,calc(100dvh-14rem))]"}`}>
      {current?.error ? <div className="grid justify-items-start gap-2 p-3 text-sm"><StatusLine error>{current.error === "missing" ? "That chapter isn’t in the library." : "This chapter could not be loaded."}</StatusLine>
        {current.error === "failed" && <button type="button" className={actionButtonClass("tonal")} onClick={() => { setLoaded(null); setAttempt(value => value + 1); }}>Try again</button>}</div>
      : !chapter ? <div className="grid gap-3 p-3">{[1, 2, 3, 4].map(row => <Skeleton key={row} className="h-14 w-full" />)}</div>
      : <>
        {fetched === "failed" && edition && <div className="px-3 pt-2"><StatusNotice tone="error" retry={() => retryEditionTexts(place.slug, String(place.chapter), edition.slug)}>{edition.title} could not be loaded.</StatusNotice></div>}
        <ol className="pb-3">{chapter.verses.map(verse => {
          const match = links && Object.hasOwn(links, verse.number) ? links[verse.number] : null;
          const words = !edition ? verse.translation : edition.language ? typeof fetched === "object" && fetched && Object.hasOwn(fetched, verse.osisId) ? fetched[verse.osisId] : "" : publicTranslationText(verse.publicTranslationTexts, edition.slug) ?? "";
          const lang = scriptureHtmlLang(chapter.languageCode);
          const active = chosen === verse.osisId, picked = place.picked && place.verse === verse.number, ref = `${name(chapter.slug, chapter.title)} ${chapter.chapter}:${verse.number}`;
          const take = () => onVerse?.({ id: verse.osisId, book: chapter.slug, chapter: chapter.chapter, verse: verse.number, title: name(chapter.slug, chapter.title), translationEditing: chapter.translationEditing });
          return <li key={verse.osisId} data-verse={verse.number} aria-current={picked || undefined} className={`grid min-w-0 ${links ? "grid-cols-[2.75rem_minmax(0,1fr)_2.75rem]" : "grid-cols-[2.75rem_minmax(0,1fr)] pe-3"} ${onVerse ? "cursor-pointer" : ""} ${active ? "bg-highlight-selection" : picked ? "bg-md-surface-high" : ""}`}
            onClick={event => { if (onVerse && event.target instanceof Element && !event.target.closest("a,button") && !window.getSelection()?.toString()) { event.currentTarget.querySelector<HTMLElement>("button")?.focus({ preventScroll: true }); take(); } }}>
            {onVerse ? <button type="button" aria-pressed={active} aria-label={`Open commentary for ${ref}`} onClick={take} className="grid size-11 place-items-center rounded-full text-xs text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">{verse.number}</button>
              : <span className="grid h-11 place-items-center text-xs text-fg-secondary">{verse.number}</span>}
            <div className="grid min-w-0 content-start gap-1 py-2">
              {mode !== "translation" && !edition && verse.original && <p lang={lang} dir={chapter.direction} className={`${scriptureScriptClass(chapter.languageCode, chapter.direction)} wrap-anywhere`}>{lang === "he" ? displayHebrew(verse.original, prefs) : verse.original}</p>}
              {mode !== "original" && (fetched === "loading" ? <Skeleton className="h-6 w-full" /> : words ? <p lang={edition?.language ?? "en"} dir={edition?.language === "ar" ? "rtl" : "ltr"} className={`${edition?.language === "ar" ? "scripture-ar" : "scripture-en"} whitespace-pre-wrap wrap-anywhere`}>{words}</p> : edition && fetched !== "failed" ? <p className="text-xs text-fg-secondary">Not in this edition.</p> : null)}
            </div>
            {match && <button type="button" className={actionButtonClass("quiet", true)} title={`Open ${name(otherSlug, "")} ${match.replace(".", ":")}`} aria-label={`Verse ${verse.number}, open its match at ${match.replace(".", ":")}`} onClick={() => { handRef.current = null; send({ type: "follow", panel: id, verse: verse.number, links: links! }); }}><ArrowRightLeft aria-hidden="true" strokeWidth={1.5} className="size-4" /></button>}
          </li>;
        })}</ol>
        {chapter.work === "quran" && <div className="px-3 pb-3"><QuranAttribution license="CC BY-SA 4.0 (Corpus Coranicum Cairo 1924 Arabic); CC BY-ND 4.0 (ClearQuran)" notice={chapter.sourceAttribution ?? "Sources and licenses: Corpus Coranicum and ClearQuran."} /></div>}
      </>}
    </div>
  </section>;
}
