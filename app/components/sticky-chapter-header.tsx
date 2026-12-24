"use client";

import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ReaderBrowser, type BrowsePosition } from "./reader-browser";
import { ReaderPaneOptions } from "./reader-options";
import { confirmWorkspaceNavigation } from "./guarded-workspace-link";
import { useOverlayScroll } from "./use-overlay-scroll";
import { bookRef } from "@/lib/library";
import { bookPickerStart, browserStart, numberedChapterDestination, type ChapterIndex } from "@/lib/reader-navigation";
import { readerBookName, type ReaderNaming } from "@/lib/reader-names";
import type { ReaderChapter } from "@/lib/reader-types";
import type { VerseNumbering } from "@/lib/verse-numbering";

const subscribePhone = (callback: () => void) => {
  const media = window.matchMedia("(max-width:767px)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
};
const phoneSnapshot = () => window.matchMedia("(max-width:767px)").matches;
const phoneServer = () => true;
const pickerButton = "inline-flex min-h-11 min-w-11 items-center gap-1 rounded-lg px-1.5 font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring";
type Picker = { position: BrowsePosition; origin: "book"|"chapter"; chapterKey: string };

export function StickyChapterHeader({ chapter, heading: Heading, chapters, naming, project, numbering, displayChapter, displayLabel, active, actions }: {
  chapter: ReaderChapter;
  heading: "h1"|"h2";
  chapters: ChapterIndex;
  naming: ReaderNaming;
  project?: string;
  numbering: VerseNumbering;
  displayChapter: number;
  displayLabel: string;
  active:boolean;
  actions?: ReactNode;
}) {
  const router = useRouter();
  const phone = useSyncExternalStore(subscribePhone,phoneSnapshot,phoneServer);
  const [storedPicker,setPicker] = useState<Picker|null>(null);
  const chapterKey = `${chapter.slug}:${chapter.chapter}`;
  const picker = storedPicker?.chapterKey === chapterKey ? storedPicker : null;
  if (storedPicker && !picker) setPicker(null);
  const bookButton = useRef<HTMLButtonElement>(null);
  const chapterButton = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  const id = useId();
  const book = bookRef(chapter.slug);
  const bookTitle = readerBookName(naming,chapter.slug,chapter.title);
  const unit = chapter.chapterLabel ?? "Chapter";
  const location = book ? {...book,chapter:displayChapter} : undefined;
  const optionsReady = Boolean(book && chapters[chapter.slug]?.length);
  const close = () => setPicker(null);
  useLayoutEffect(() => {
    if (!picker || !phone) { sheet.current?.close(); return; }
    if (!sheet.current?.open) sheet.current?.showModal();
  },[picker,phone]);
  useOverlayScroll(panel,!!picker && !phone);
  useOverlayScroll(sheet,!!picker && phone);
  useEffect(() => {
    if (!picker) return;
    const origin = picker.origin === "book" ? bookButton.current : chapterButton.current;
    const panelNode = panel.current;
    const sheetNode = sheet.current;
    const pointerDown = (event:PointerEvent) => {
      if (!phone && event.target instanceof Node && !header.current?.contains(event.target)) setPicker(null);
    };
    const keyDown = (event:KeyboardEvent) => {
      if (!phone && event.key==="Escape") {event.preventDefault();setPicker(null);}
    };
    document.addEventListener("pointerdown",pointerDown);
    document.addEventListener("keydown",keyDown);
    return () => {
      document.removeEventListener("pointerdown",pointerDown);
      document.removeEventListener("keydown",keyDown);
      // Only restore focus if it remains in the menu or on its trigger; never
      // steal it from a user clicking a different interactive control.
      if (document.activeElement===document.body || panelNode?.contains(document.activeElement)
        || sheetNode?.contains(document.activeElement)) origin?.focus({preventScroll:true});
    };
  },[picker?.origin, phone]); // eslint-disable-line react-hooks/exhaustive-deps -- drilldown preserves focus
  function open(origin:Picker["origin"]) {
    if (picker?.origin===origin) {close();return;}
    setPicker({origin,chapterKey,position:{level:origin==="book"?bookPickerStart(chapter.slug,chapters,naming):browserStart(chapter.slug,naming)}});
  }
  const menu = picker && <ReaderBrowser chapters={chapters} location={location} position={picker.position} naming={naming}
      titleId={`${id}-title`} move={position=>setPicker(current=>current?{...current,position}:null)}
      select={(slug,number)=>{
        const href = numberedChapterDestination(project,slug,number,numbering);
        if (href && confirmWorkspaceNavigation()) {close();router.push(href);}
      }} close={close}/>;
  return <div ref={header} data-reader-sticky-header data-reader-header-key={chapterKey} data-reader-active={active?"true":undefined} className="sticky top-[var(--top-nav-height,var(--site-header-height,5rem))] z-10 flex h-14 min-w-0 items-center justify-between gap-1 border-b border-border-subtle bg-canvas forced-colors:bg-[Canvas] forced-colors:border-b-2">
    <Heading aria-label={`${bookTitle} ${unit==="Chapter"?"":unit+" "}${displayLabel}`} className="flex min-w-0 flex-1 items-center font-display text-lg font-semibold leading-tight tracking-tight">
      {optionsReady ? <>
        <button ref={bookButton} type="button" className={`${pickerButton} min-w-11 shrink truncate`} onClick={()=>open("book")} aria-label={`Choose book: ${bookTitle}`} title={bookTitle} aria-haspopup="dialog" aria-expanded={picker?.origin==="book"} aria-controls={picker?.origin==="book"?id:undefined}>
          <span className="min-w-0 truncate">{bookTitle}</span><ChevronDown className="size-3.5 shrink-0 text-fg-secondary" aria-hidden/>
        </button>
        <button ref={chapterButton} type="button" className={`${pickerButton} shrink-0 tabular-nums`} onClick={()=>open("chapter")} aria-label={`Choose ${unit.toLowerCase()}: ${displayLabel}`} title={`${unit} ${displayLabel}`} aria-haspopup="dialog" aria-expanded={picker?.origin==="chapter"} aria-controls={picker?.origin==="chapter"?id:undefined}>
          {unit!=="Chapter" && <span className="hidden sm:inline">{unit}</span>}{displayLabel}<ChevronDown className="size-3.5 text-fg-secondary" aria-hidden/>
        </button>
      </> : <span className="truncate">{bookTitle} {displayLabel}</span>}
    </Heading>
    <div className="flex shrink-0 items-center">{actions}<ReaderPaneOptions chapter={chapter} project={project} active={active}/></div>
    {picker && (phone
      ? <dialog id={id} ref={sheet} aria-labelledby={`${id}-title`} onCancel={event=>{event.preventDefault();close();}} onClose={close}
        onClick={event=>{if(event.target===event.currentTarget){const r=event.currentTarget.getBoundingClientRect();if(event.clientY<r.top)close();}}}
        className="dx-scroll fixed inset-x-0 top-auto bottom-0 m-0 mx-auto max-h-[min(80dvh,30rem)] w-full max-w-lg overflow-auto overscroll-contain rounded-t-3xl bg-md-dialog p-2 pb-[max(.5rem,env(safe-area-inset-bottom))] text-fg-primary backdrop:bg-scrim/45">{menu}</dialog>
      : <div id={id} ref={panel} aria-labelledby={`${id}-title`} role="dialog" className="dx-scroll absolute start-0 top-full z-50 mt-1 max-h-[min(65dvh,24rem)] w-[min(100%,20rem)] overflow-auto overscroll-contain rounded-2xl bg-md-dialog p-2 shadow-xl ring-1 ring-border-subtle">{menu}</div>)}
  </div>;
}
