"use client";

import { BookOpen, FileText, MessageSquare, Search, ListFilter, Users } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ReaderBrowser, browserChoice as choice, type BrowsePosition } from "@/app/components/reader-browser";
import { useOverlayScroll } from "@/app/components/use-overlay-scroll";
import { bookRef } from "@/lib/library";
import { PROJECT_READER_SELECTION, READER_VISIBLE_REFERENCE, projectPassageHref } from "@/lib/project-passage";
import { browserStart, numberedChapterDestination, numberedChapterIndex, readerLocation, type ChapterIndex } from "@/lib/reader-navigation";
import { displayedVerseAddresses, type VerseNumbering } from "@/lib/verse-numbering";
import { readerBookName, type ReaderNaming } from "@/lib/reader-names";
import { typedProjectReference } from "@/lib/project-numbered-reference";
import { referenceHref, referenceLabel, searchReferences } from "@/lib/references";
import { rankSearch, searchTypes, searchTypeLabels, type SearchHit, type SearchType } from "@/lib/site-search";

const panel = "dx-scroll absolute start-0 top-full z-50 mt-2 max-h-[min(65dvh,24rem)] w-[max(100%,min(15rem,calc(100vw-4.5rem)))] overflow-auto overscroll-contain rounded-2xl bg-md-dialog p-2 shadow-xl ring-1 ring-border-subtle";
const typeIcon = {all: ListFilter, verse: BookOpen, article: FileText, commentary: MessageSquare, users: Users};
type Visible = { book: string; chapter: number; pathname: string; displayChapter?: number; verse?: number };

export function ReferenceSearch({ chapters, numberingByProject, naming = "neutral" }: { chapters: ChapterIndex; numberingByProject: Record<string, VerseNumbering>; naming?: ReaderNaming }) {
  const router = useRouter();
  const routePathname = usePathname() ?? "";
  const [visible, setVisible] = useState<Visible | null>(null);
  const passage = readerLocation(routePathname) && visible && typeof window !== "undefined" && visible.pathname === window.location.pathname ? visible : null;
  const pathname = passage?.pathname ?? routePathname;
  const candidate = readerLocation(pathname);
  const route = candidate && chapters[candidate.book.slug]?.includes(candidate.chapter) ? candidate : null;
  const displayedBook = (passage && bookRef(passage.book)) || route?.book;
  const chapter = passage?.chapter ?? route?.chapter;
  const project = route?.project ?? /^\/projects\/([a-z0-9-]+)(?:\/|$)/.exec(pathname)?.[1];
  const numbering = project ? numberingByProject[project] ?? "hebrew" : "hebrew";
  const displayChapter = passage?.displayChapter ?? (displayedBook && chapter
    ? displayedVerseAddresses(numbering,displayedBook.osis,{chapter,verse:passage?.verse ?? 1})[0]?.chapter ?? chapter : undefined);
  const label = displayedBook && displayChapter ? `${readerBookName(naming, displayedBook.slug, displayedBook.title)} ${displayChapter}` : "";
  const id = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const root = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [query, setQuery] = useState("");
  const [type, setType] = useState<SearchType>("all");
  const TypeIcon = typeIcon[type];
  const [searchOpen, setSearchOpen] = useState(false);
  const [cursor, setCursor] = useState(-1);
  const [browse, setBrowse] = useState<(BrowsePosition & { pathname: string }) | null>(null);
  const [remote, setRemote] = useState<{ key: string; results: SearchHit[]; failed?: boolean } | null>(null);
  const navigation = browse?.pathname === pathname ? browse : null;
  const text = query.trim();
  const key = JSON.stringify([text, type, project ?? "", numbering]);
  const typed = text && (type === "all" || type === "verse") ? typedProjectReference(text,numbering) : null;
  const local: SearchHit[] = typed ? typed.targets.flatMap((target,index) => {
    const number = target.chapter ?? 1;
    if (!chapters[target.slug]?.includes(number)) return [];
    const ref = typed.reference;
    const title = referenceLabel({...ref,title:readerBookName(naming,ref.slug,ref.title)});
    const variant = typed.targets.length > 1 ? ` (part ${index + 1} of ${typed.targets.length})` : "";
    const href = project ? projectPassageHref(project,target.slug,number,target.verseStart ?? undefined,target.verseEnd ?? undefined) : referenceHref(target);
    return [{kind:"verse",title:title+variant,href,detail:typed.explicitHebrew?"Hebrew Bible numbering":undefined}];
  }) : text && (type === "all" || type === "verse") ? searchReferences(text,4).flatMap(ref => {
    const number = ref.chapter ?? 1;
    if (!chapters[ref.slug]?.includes(number)) return [];
    return [{kind:"verse",title:referenceLabel({...ref,title:readerBookName(naming,ref.slug,ref.title)}),
      href:project ? projectPassageHref(project,ref.slug,number) : referenceHref(ref)}];
  }) : [];
  const matches = remote?.key === key ? remote : null;
  const hits = rankSearch([...local,...(matches?.results ?? []).map(hit => {
    const book = hit.book && bookRef(hit.book);
    if (!book || !hit.chapter) return hit;
    const name = readerBookName(naming,book.slug,book.title);
    const reference = `${name} ${hit.displayReference ?? `${hit.chapter}${hit.verse ? ":" + hit.verse : ""}`}`;
    return hit.kind === "verse" ? {...hit,title:reference} : {...hit,detail:reference};
  })],type);
  const showPanel = !navigation && searchOpen && text.length > 0;
  const showHits = showPanel && hits.length > 0;
  const pending = showPanel && text.length >= 2 && !matches;
  useOverlayScroll(listRef, showHits);

  useEffect(() => {
    if (!searchOpen || text.length < 2 || navigation) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/search",{
          method:"POST", headers:{"Content-Type":"application/json"},
          body:JSON.stringify({q:text,type,project}),signal:controller.signal,cache:"no-store",
        });
        if (!response.ok) throw new Error("Search unavailable");
        const data = await response.json() as {results:SearchHit[]};
        if (!controller.signal.aborted) setRemote({key,results:data.results});
      } catch {
        if (!controller.signal.aborted) setRemote({key,results:[],failed:true});
      }
    }, 160);
    return () => {window.clearTimeout(timer);controller.abort();};
  },[key,navigation,project,searchOpen,text,type]);

  useEffect(() => {
    function update(event: Event) {
      const detail = (event as CustomEvent<Visible>).detail;
      if (detail?.pathname === window.location.pathname && bookRef(detail.book) && detail.chapter > 0) setVisible(detail);
    }
    window.addEventListener(PROJECT_READER_SELECTION, update);
    window.addEventListener(READER_VISIBLE_REFERENCE, update);
    return () => {
      window.removeEventListener(PROJECT_READER_SELECTION, update);
      window.removeEventListener(READER_VISIBLE_REFERENCE, update);
    };
  }, []);

  useEffect(() => {
    if (showHits && cursor >= 0) listRef.current?.querySelectorAll("li")[cursor]?.scrollIntoView({ block:"nearest" });
  },[cursor,showHits]);

  useEffect(() => {
    if (!navigation && !searchOpen) return;
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) {
        setBrowse(null);setSearchOpen(false);
      }
    }
    document.addEventListener("pointerdown",dismiss);
    return () => document.removeEventListener("pointerdown",dismiss);
  },[navigation,searchOpen]);

  function closeBrowser() { setBrowse(null); trigger.current?.focus(); }
  function go(hit: SearchHit) {
    setQuery("");setSearchOpen(false);setBrowse(null);setCursor(-1);input.current?.blur();
    router.push(hit.href);
  }

  return (
    <form ref={root} role="search" aria-label="DrashX search" className="relative w-full min-w-0"
      onBlur={event => {
        if (!(event.relatedTarget instanceof Node) || root.current?.contains(event.relatedTarget)) return;
        setSearchOpen(false);setBrowse(null);
      }}
      onKeyDown={event => {
        if (event.key === "Escape" && navigation) {event.preventDefault();closeBrowser();}
      }}
      onSubmit={event => {
        event.preventDefault();
        if (!navigation && hits[cursor < 0 ? 0 : cursor]) go(hits[cursor < 0 ? 0 : cursor]);
        else {setSearchOpen(true);input.current?.focus();}
      }}>
      <label className="sr-only" htmlFor={`${id}-input`}>Search DrashX</label>
      <div className="flex min-h-11 w-full min-w-0 items-center gap-1 rounded-full border border-border-control bg-surface focus-within:border-focus-ring focus-within:ring-1 focus-within:ring-focus-ring">
        <label className="relative grid h-11 w-12 shrink-0 place-items-center rounded-s-full border-e border-border-subtle focus-within:outline-2 focus-within:outline-focus-ring sm:w-auto">
          <span className="sr-only">Search type</span>
          <TypeIcon aria-hidden="true" className={`size-4 sm:hidden ${type === "all" ? "text-fg-secondary" : "text-md-primary"}`} />
          <select value={type} title={"Search type: "+searchTypeLabels[type]} className="absolute inset-0 h-full min-h-11 w-full min-w-11 cursor-pointer opacity-0 sm:static sm:w-auto sm:rounded-s-full sm:bg-surface sm:px-2 sm:text-xs sm:text-fg-primary sm:opacity-100"
            onChange={event => {setType(event.target.value as SearchType);setCursor(-1);setBrowse(null); if (text) setSearchOpen(true);}}>
            {searchTypes.map(option => <option key={option} value={option}>{searchTypeLabels[option]}</option>)}
          </select>
        </label>
        <Search aria-hidden="true" className="pointer-events-none hidden size-4 shrink-0 text-fg-secondary lg:block" />
        <input ref={input} id={`${id}-input`} role="combobox" value={query} maxLength={120}
          placeholder={label || "Search DrashX"}
          aria-autocomplete="list" aria-expanded={showHits}
          aria-controls={showHits ? `${id}-results` : undefined}
          aria-activedescendant={showHits && cursor >= 0 && hits[cursor] ? `${id}-result-${cursor}` : undefined}
          aria-describedby={label ? `${id}-location` : undefined}
          autoCapitalize="off" autoComplete="off" spellCheck={false}
          className="min-h-11 min-w-0 flex-1 truncate bg-transparent py-2 pe-1.5 text-base text-fg-primary outline-none placeholder:text-fg-secondary sm:text-sm"
          onChange={event=>{setQuery(event.target.value);setCursor(-1);setSearchOpen(true);}}
          onFocus={()=>{setBrowse(null);setSearchOpen(true);}}
          onKeyDown={event=>{
            if (event.key==="Escape") {event.preventDefault();setQuery("");setSearchOpen(false);setCursor(-1);}
            else if (hits.length && (event.key==="ArrowDown" || event.key==="ArrowUp")) {
              event.preventDefault();setSearchOpen(true);
              const step=event.key==="ArrowDown" ? 1 : -1;
              setCursor(previous=>previous<0 ? (step===1 ? 0 : hits.length-1) : (previous+step+hits.length)%hits.length);
            }
          }}/>
        {label && <span className="sr-only" id={`${id}-location`}>Current passage: {label}</span>}
        <button ref={trigger} type="button" className={`${choice} hidden min-w-11 shrink-0 items-center justify-center rounded-full md:inline-flex`}
          aria-label="Browse books and chapters" title="Browse books and chapters" aria-haspopup="dialog" aria-expanded={!!navigation}
          aria-controls={navigation ? `${id}-browser` : undefined}
          onClick={()=>{setSearchOpen(false);setQuery("");setCursor(-1);setBrowse(navigation ? null : {pathname,level:browserStart(displayedBook?.slug, naming)});}}>
          <BookOpen aria-hidden="true" className="size-4"/>
        </button>
      </div>
      <span className="sr-only" role="status">{showHits ? `${hits.length} ${hits.length === 1 ? "match" : "matches"}` : ""}</span>
      {showPanel && (showHits ? (
        <ul id={`${id}-results`} role="listbox" aria-label="Search results" ref={listRef} className={panel}>
          {hits.map((hit,index) => <li key={hit.href} id={`${id}-result-${index}`} role="option" aria-selected={index===cursor}
            className={`${choice} flex cursor-pointer items-center gap-2 px-2 py-1.5 aria-selected:bg-md-primary-container aria-selected:text-md-on-primary-container`}
            onPointerDown={event => {if(event.pointerType === "mouse") event.preventDefault();}} onClick={()=>go(hit)}>
            <span className="min-w-0 flex-1"><span className="block truncate font-medium">{hit.title}</span>
              {hit.detail && <span className="line-clamp-1 text-xs text-fg-secondary">{hit.detail}</span>}</span>
            <span className="shrink-0 text-xs text-fg-secondary">{hit.kind==="users" ? "User" : searchTypeLabels[hit.kind]}</span>
          </li>)}
        </ul>
      ) : <p role="status" className={`${panel} px-3 py-2 text-sm text-fg-secondary`}>
        {pending ? "Searching…" : text.length < 2 ? "Type at least two characters."
          : matches?.failed ? "Search is temporarily unavailable."
          : (!project && (type==="article" || type==="commentary")) ? "Open a project to search its writing." : "No matches found."}
      </p>)}
      {navigation && <div id={`${id}-browser`} role="dialog" aria-labelledby={`${id}-title`} className={panel}>
        <ReaderBrowser chapters={numberedChapterIndex(chapters,numbering)} naming={naming} position={navigation} titleId={`${id}-title`}
          location={displayedBook && displayChapter ? {...displayedBook,chapter:displayChapter} : undefined}
          move={position => setBrowse({...position,pathname})} close={closeBrowser}
          select={(book,number)=>{const target=numberedChapterDestination(project,book,number,numbering);if(target){closeBrowser();router.push(target);}}}/>
      </div>}
    </form>
  );
}
