"use client";
import { countEvent } from "@/lib/analytics-tag";
import { searchPillClass } from "./search-field";
import {semanticIcons} from "@/app/components/semantic-icons";
import {useIdentityCard} from "./identity-card-provider";
import {useRouteFeedback} from "./route-feedback";
import {useWorkspaceNavigation} from "./guarded-workspace-link";

import { Check, ChevronDown, Search } from "lucide-react";
import { usePathname, useSelectedLayoutSegments } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ReaderBrowser, browserChoice as choice, type BrowsePosition } from "@/app/components/reader-browser";
import { useOverlayScroll } from "@/app/components/use-overlay-scroll";
import { bookRef } from "@/lib/library";
import { PROJECT_READER_SELECTION, READER_VISIBLE_REFERENCE, projectPassageHref } from "@/lib/project-passage";
import { browserStart, chapterDestination, numberedChapterDestination, numberedChapterIndex, readerLocation, type ChapterIndex } from "@/lib/reader-navigation";
import { displayedVerseAddresses, type VerseNumbering } from "@/lib/verse-numbering";
import { readerBookName, type ReaderNaming } from "@/lib/reader-names";
import { typedProjectReference } from "@/lib/project-numbered-reference";
import { parseQuranLookup } from "@/lib/quran-reference";
import { referenceHref, referenceLabel, searchReferences } from "@/lib/references";
import { hasRelatedPassages, relatedPassagesHref } from "@/lib/related-passages";
import { findCollections } from "@/lib/collection-search";
import { findParashahMatches, parashahSearchHit } from "@/lib/parashah-search";
import { canSearchScripture } from "@/lib/scripture-search";
import { normalizeStrongId,strongConcordanceHref } from "@/lib/strongs-lookup";
import { ScriptureSearchDialog } from "./scripture-search-dialog";
import { rankSearch, resolveSearchQuery, searchTypes, searchTypeLabels, type SearchHit, type SearchType } from "@/lib/site-search";

const panelSurface = "dx-scroll absolute start-0 top-full z-50 mt-2 max-h-[min(65dvh,24rem)] overflow-auto overscroll-contain rounded-2xl bg-md-dialog p-2 shadow-xl ring-1 ring-border-subtle";
const panel = `${panelSurface} w-[max(100%,min(15rem,calc(100vw-4.5rem)))]`;
const typeIcon = {verse: semanticIcons.books, article: semanticIcons.articles, commentary: semanticIcons.commentary, resource: semanticIcons.resources, users: semanticIcons.people};
const groupLabels: Record<SearchHit["kind"], string> = {verse:"Verse", article:"Articles", commentary:"Commentary", resource:"Resources", users:"Users"};
type Visible = { book: string; chapter: number; pathname: string; displayChapter?: number; verse?: number };

export function ReferenceSearch({ chapters, numberingByProject, naming = "neutral" }: { chapters: ChapterIndex; numberingByProject: Record<string, VerseNumbering>; naming?: ReaderNaming }) {
  const {navigate}=useRouteFeedback();
  const confirmWorkspaceNavigation=useWorkspaceNavigation();
  const routePathname = usePathname() ?? "";
  // A real destination changes the router tree; continuous scrolling only
  // replaces the URL. Scope an unfinished search to the mounted destination.
  const destination = JSON.stringify(useSelectedLayoutSegments());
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
  const listRef = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const typeTrigger = useRef<HTMLButtonElement>(null);
  const typeMenu = useRef<HTMLDivElement>(null);
  const [typeOpen, setTypeOpen] = useState(false);
  const [draft, setDraft] = useState({ destination, text: "" });
  if (draft.destination !== destination) setDraft({ destination, text: "" });
  const query = draft.destination === destination ? draft.text : "";
  const setQuery = (text: string) => setDraft({ destination, text });
  const [type, setType] = useState<SearchType>("all");
  const TypeIcon = type === "all" ? null : typeIcon[type];
  const [searchOpen, setSearchOpen] = useState(false);
  const [fullSearch,setFullSearch] = useState<{query:string;destination:string}|null>(null);
  const [cursor, setCursor] = useState(-1);
  const [browse, setBrowse] = useState<(BrowsePosition & { pathname: string }) | null>(null);
  const [remote, setRemote] = useState<{ key: string; results: SearchHit[]; failed?: boolean } | null>(null);
  const navigation = !route && browse?.pathname === pathname ? browse : null;
  const text = query.trim();
  const {query: term, type: effectiveType, peopleShortcut} = resolveSearchQuery(text,type);
  const strong=effectiveType==="all"||effectiveType==="verse" ? normalizeStrongId(text) : null;
  const key = JSON.stringify([text, type, project ?? "", numbering]);
  const quranContext=displayedBook?.categorySlug==="quran"||pathname==="/browse/quran"||pathname.startsWith("/browse/quran/");
  const lookupText=quranContext&&parseQuranLookup(text,true)?"Quran "+text:text;
  const typed = text && (effectiveType === "all" || effectiveType === "verse") ? typedProjectReference(lookupText,numbering) : null;
  const portions = !(typed?.reference.chapter) && (effectiveType==="all"||effectiveType==="verse")
    ? findParashahMatches(text) : {primary:[],secondary:[],ambiguousExact:false};
  const portionHits = (rows:typeof portions.primary)=>rows.filter(row=>chapters[row.book.slug]?.includes(row.chapter)).map(row=>parashahSearchHit(row,project,numbering,naming));
  // "Torah" or "Book of Mormon" opens that collection at its first chapter. A book or verse always comes first.
  const collections = !typed && !portions.primary.length && (effectiveType==="all"||effectiveType==="verse")
    ? findCollections(text,chapters,naming,project) : {exact:[],suggested:[]};
  const local: SearchHit[] = portions.primary.length ? [] : collections.exact.length ? collections.exact : typed ? typed.targets.flatMap((target,index) => {
    const number = target.chapter ?? 1;
    if (!chapters[target.slug]?.includes(number)) return [];
    const ref = typed.reference;
    const title = referenceLabel({...ref,title:readerBookName(naming,ref.slug,ref.title)});
    const variant = typed.targets.length > 1 ? ` (part ${index + 1} of ${typed.targets.length})` : "";
    const href = project ? projectPassageHref(project,target.slug,number,target.verseStart ?? undefined,target.verseEnd ?? undefined) : referenceHref(target);
    const hit:SearchHit = {kind:"verse",title:title+variant,href,detail:typed.explicitHebrew?"Hebrew Bible numbering":undefined};
    // One typed verse also leads to its cross-references, without a second search.
    return target.verseStart && hasRelatedPassages(ref.osis) ? [hit,{kind:"resource" as const,title:"Related passages",detail:title+variant,href:relatedPassagesHref(referenceLabel(target))}] : [hit];
  }) : text && (effectiveType === "all" || effectiveType === "verse") ? searchReferences(text,4).flatMap(ref => {
    const number = ref.chapter ?? 1;
    if (!chapters[ref.slug]?.includes(number)) return [];
    return [{kind:"verse",title:referenceLabel({...ref,title:readerBookName(naming,ref.slug,ref.title)}),
      href:project ? projectPassageHref(project,ref.slug,number) : referenceHref(ref)}];
  }) : [];
  const matches = remote?.key === key ? remote : null;
  const hits:SearchHit[] = strong ? [{kind:"verse",title:"Strong’s "+strong,href:strongConcordanceHref(strong)!,detail:strong.startsWith("H")?"Hebrew concordance":"Greek concordance"}] : rankSearch([...portionHits(portions.primary),...local,...collections.suggested,...(matches?.results ?? []).map(hit => {
    const book = hit.book && bookRef(hit.book);
    if (!book || !hit.chapter) return hit;
    const name = readerBookName(naming,book.slug,book.title);
    const reference = `${name} ${hit.displayReference ?? `${hit.chapter}${hit.verse ? ":" + hit.verse : ""}`}`;
    return hit.kind === "verse" ? {...hit,title:reference} : {...hit,detail:reference};
  }),...(portions.ambiguousExact?[]:portionHits(portions.secondary))],effectiveType,!typed&&!portions.primary.length&&!local.length&&!collections.suggested.length);
  const canOpenFull = !strong && (effectiveType==="all"||effectiveType==="verse") && canSearchScripture(term) && !typed?.reference.chapter;
  const preferredFull = canOpenFull && !typed && !portions.primary.length && !local.length;
  const showPanel = !navigation && !typeOpen && searchOpen && text.length > 0;
  const showHits = showPanel && hits.length > 0;
  const pending = !strong && showPanel && term.length >= 2 && !matches;
  useOverlayScroll(listRef, showPanel);
  useOverlayScroll(typeMenu, typeOpen);

  useEffect(() => {
    if (strong || !searchOpen || term.length < 2 || navigation) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/search",{
          method:"POST", headers:{"Content-Type":"application/json"},
          body:JSON.stringify({q:effectiveType==="verse"||effectiveType==="all"?lookupText:text,type,project:effectiveType==="users"||effectiveType==="resource" ? undefined : project}),signal:controller.signal,cache:"no-store",
        });
        if (!response.ok) throw new Error("Search unavailable");
        const data = await response.json() as {results:SearchHit[]};
        if (!controller.signal.aborted) setRemote({key,results:data.results});
      } catch {
        if (!controller.signal.aborted) setRemote({key,results:[],failed:true});
      }
    }, 160);
    return () => {window.clearTimeout(timer);controller.abort();};
  },[effectiveType,key,navigation,project,searchOpen,strong,term,text,type,lookupText]);

  useEffect(() => {
    function update(event: Event) {
      const detail = (event as CustomEvent<Visible>).detail;
      if (!detail || detail.pathname !== window.location.pathname) return;
      const location = readerLocation(detail.pathname);
      // A queued verse selection from the outgoing reader can carry the new
      // browser URL. It is not the location of the newly mounted chapter.
      if (location?.book.slug === detail.book && location.chapter === detail.chapter) setVisible(detail);
    }
    window.addEventListener(PROJECT_READER_SELECTION, update);
    window.addEventListener(READER_VISIBLE_REFERENCE, update);
    return () => {
      window.removeEventListener(PROJECT_READER_SELECTION, update);
      window.removeEventListener(READER_VISIBLE_REFERENCE, update);
    };
  }, []);

  useEffect(() => {
    if (showHits && cursor >= 0) listRef.current?.querySelectorAll('[role="option"]')[cursor]?.scrollIntoView({ block:"nearest" });
  },[cursor,showHits]);

  useEffect(() => {
    if (!navigation && !searchOpen && !typeOpen) return;
    function dismiss(event: PointerEvent) {
      if(document.querySelector("dialog[data-dx-action-confirmation][open]"))return;
      if (event.target instanceof Node && !root.current?.contains(event.target)) {
        setBrowse(null);setSearchOpen(false);setTypeOpen(false);
      }
    }
    document.addEventListener("pointerdown",dismiss);
    return () => document.removeEventListener("pointerdown",dismiss);
  },[navigation,searchOpen,typeOpen]);

  // Ctrl+K or ⌘K, from anywhere except under an open dialog.
  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.isComposing) return;
      if (document.querySelector("dialog:modal") || !input.current?.checkVisibility()) return;
      event.preventDefault();
      input.current.focus();
      input.current.select();
    }
    document.addEventListener("keydown", focusSearch);
    return () => document.removeEventListener("keydown", focusSearch);
  }, []);

  useEffect(() => {
    if (typeOpen) typeMenu.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
  }, [typeOpen]);

  function closeTypes() {
    setTypeOpen(false);
    typeTrigger.current?.focus();
  }
  function toggleTypes() {
    if (typeOpen) { closeTypes(); return; }
    setBrowse(null);
    setSearchOpen(false);
    setTypeOpen(true);
  }
  function chooseType(next: SearchType) {
    setType(next);
    setCursor(-1);
    closeTypes();
    if (text) setSearchOpen(true);
  }
  function closeBrowser() { setBrowse(null); trigger.current?.focus(); }
  function openFullSearch() {
    setFullSearch({query:term,destination});setSearchOpen(false);setQuery("");setCursor(-1);
  }
  function closeFullSearch() {setFullSearch(null);requestAnimationFrame(()=>input.current?.focus({preventScroll:true}));}
  function submitSearch() {
    if (navigation || typeOpen) return;
    if (query.trim()) countEvent("search_used");
    if (cursor<0 && preferredFull && (!hits.length || hits[0]?.kind==="verse" && Boolean(hits[0]?.book))) {openFullSearch();return;}
    const target = hits[cursor < 0 ? 0 : cursor] ?? (cursor >= 0 ? hits[0] : undefined);
    if (target) go(target);
    else { setSearchOpen(true); input.current?.focus({ preventScroll: true }); }
  }
  const openIdentity=useIdentityCard();
  async function go(hit: SearchHit) {
    const handle=hit.kind==="users"?/^\/people\/([a-z][a-z0-9-]{2,29})$/.exec(hit.href)?.[1]:null;
    if(handle&&openIdentity&&input.current){
      setQuery("");setSearchOpen(false);setBrowse(null);setCursor(-1);input.current.blur();
      openIdentity(handle,input.current);return;
    }
    // A navigation request is not permission to discard an open authoring draft.
    if(!await confirmWorkspaceNavigation(document,input.current))return;
    if(navigate(hit.href)){setQuery("");setSearchOpen(false);setBrowse(null);setCursor(-1);input.current?.blur();}
  }

  return (
    <>
    <form ref={root} role="search" aria-label="DrashX search" className="relative w-full min-w-0"
      onBlur={event => {
        if(document.querySelector("dialog[data-dx-action-confirmation][open]"))return;
        if (!(event.relatedTarget instanceof Node) || root.current?.contains(event.relatedTarget)) return;
        setSearchOpen(false);setBrowse(null);setTypeOpen(false);
      }}
      onKeyDown={event => {
        if (event.key !== "Escape") return;
        if (typeOpen) { event.preventDefault(); closeTypes(); }
        else if (navigation) {event.preventDefault();closeBrowser();}
      }}
      onSubmit={event => {
        event.preventDefault();
        submitSearch();
      }}>
      <label className="sr-only" htmlFor={`${id}-input`}>Search DrashX</label>
      <div className="flex min-w-0 items-center gap-2">
        <div data-search-field className={`${searchPillClass} flex-1`}>
          <button ref={typeTrigger} data-mobile-search-type={type} type="button"
            aria-label={`Search type: ${searchTypeLabels[type]}`}
            aria-haspopup="menu" aria-expanded={typeOpen}
            aria-controls={typeOpen ? `${id}-types` : undefined}
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-s-full border-e border-border-subtle px-2 text-xs font-medium text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring sm:px-3"
            onClick={toggleTypes}
            onKeyDown={event => {
              if (!typeOpen && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
                event.preventDefault(); toggleTypes();
              }
            }}>
            {TypeIcon ? <TypeIcon aria-hidden="true" className="size-4 text-fg-secondary" /> : <span>All</span>}
            <ChevronDown aria-hidden="true" className="size-3 text-fg-secondary" />
          </button>
          <input ref={input} id={`${id}-input`} role="combobox" value={query} maxLength={120}
            placeholder={quranContext?"Surah or ayah (2:255)":"Search DrashX"}
            aria-autocomplete="list" aria-expanded={showHits}
            aria-controls={showHits ? `${id}-results` : undefined}
            aria-activedescendant={showHits && cursor >= 0 && hits[cursor] ? `${id}-result-${cursor}` : undefined}
            aria-describedby={label ? `${id}-location` : undefined}
            aria-keyshortcuts="Control+K Meta+K" enterKeyHint="search" autoCapitalize="off" autoComplete="off" spellCheck={false}
            className="min-h-11 min-w-0 flex-1 truncate bg-transparent py-2 ps-2 pe-2.5 text-base sm:ps-3 text-fg-primary outline-none placeholder:text-fg-secondary md:text-sm"
            onChange={event=>{setQuery(event.target.value);setCursor(-1);setSearchOpen(true);}}
            onFocus={()=>{setBrowse(null);setTypeOpen(false);setSearchOpen(true);}}
            onKeyDown={event=>{
              if (event.key === "Enter" && !event.nativeEvent.isComposing && event.keyCode !== 229) {
                event.preventDefault();
                submitSearch();
              } else if (event.key==="Escape") {event.preventDefault();setQuery("");setSearchOpen(false);setCursor(-1);}
              else if (hits.length && (event.key==="ArrowDown" || event.key==="ArrowUp")) {
                event.preventDefault();setSearchOpen(true);
                const step=event.key==="ArrowDown" ? 1 : -1;
                setCursor(previous=>previous<0 ? (step===1 ? 0 : hits.length-1) : (previous+step+hits.length)%hits.length);
              }
            }}/>
          {/* A real submit control lets mobile keyboards submit the form without narrowing the field. */}
          <button type="submit" tabIndex={-1} className="sr-only">Submit search</button>
          {label && <span className="sr-only" id={`${id}-location`}>Current passage: {label}</span>}
        </div>
        {!route && <div className="group/library relative hidden shrink-0 md:flex">
          <button ref={trigger} type="button" className={`${choice} inline-flex min-w-11 items-center justify-center`}
            aria-label="Browse books and chapters" aria-haspopup="dialog" aria-expanded={!!navigation}
            aria-controls={navigation ? `${id}-browser` : undefined}
            onClick={()=>{setTypeOpen(false);setSearchOpen(false);setQuery("");setCursor(-1);setBrowse(navigation ? null : {pathname,level:browserStart(displayedBook?.slug, naming)});}}>
            <semanticIcons.books aria-hidden="true" className="size-4"/>
          </button>
          {!navigation && <span aria-hidden="true" className="pointer-events-none absolute end-0 top-full z-40 mt-2 hidden whitespace-nowrap rounded-lg bg-md-dialog px-2 py-1 text-xs text-fg-primary shadow-md ring-1 ring-border-subtle group-hover/library:block group-has-[:focus-visible]/library:block">Browse books and chapters</span>}
        </div>}
      </div>
      {typeOpen && <div ref={typeMenu} id={`${id}-types`} role="menu" aria-label="Search type"
        className={`${panelSurface} grid w-48 max-w-full gap-0.5`}
        onKeyDown={event => {
          const items = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')];
          const current = items.indexOf(document.activeElement as HTMLButtonElement);
          if (event.key === "Tab") { closeTypes(); return; }
          const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1
            : event.key === "ArrowDown" ? (current + 1) % items.length
            : event.key === "ArrowUp" ? (current + items.length - 1) % items.length : null;
          if (next !== null) { event.preventDefault(); items[next]?.focus(); }
        }}>
        {searchTypes.map(option => {
          const Icon = option === "all" ? null : typeIcon[option];
          return <button key={option} type="button" role="menuitemradio" aria-checked={type === option} tabIndex={-1}
            className={`${choice} flex items-center gap-2.5 px-2.5 text-start aria-checked:bg-md-secondary-container aria-checked:text-md-on-secondary-container`}
            onClick={() => chooseType(option)}>
            {Icon ? <Icon aria-hidden="true" className="size-4 shrink-0" /> : <span aria-hidden="true" className="size-4 shrink-0" />}
            <span className="flex-1">{searchTypeLabels[option]}</span>
            {type === option && <Check aria-hidden="true" className="size-4 shrink-0" />}
          </button>;
        })}
      </div>}
      <span className="sr-only" role="status">{showHits ? `${hits.length} ${hits.length === 1 ? "match" : "matches"}` : ""}</span>
      {showPanel && <div ref={listRef} className={panel}>
      {showHits ? (
        <div id={`${id}-results`} role="listbox" aria-label="Search results" className="grid gap-0.5">
          {searchTypes.slice(1).map(kind => {
            if (kind === "all") return null;
            const options = hits.flatMap((hit,index) => hit.kind === kind ? [{hit,index}] : []);
            if (!options.length) return null;
            const heading = `${id}-group-${kind}`;
            return <div key={kind} role="group" aria-labelledby={heading} className="grid gap-0.5 not-first:mt-2">
              <div id={heading} className="mx-2 border-b border-border-subtle pb-1 text-xs font-semibold text-fg-secondary">
                {groupLabels[kind]}
              </div>
              {options.map(({hit,index}) => <div key={hit.href} id={`${id}-result-${index}`} role="option" aria-selected={index===cursor}
                className={`${choice} flex cursor-pointer items-center gap-2 px-2 py-1.5 aria-selected:bg-md-secondary-container aria-selected:text-md-on-secondary-container`}
                onPointerDown={event => {if(event.pointerType === "mouse") event.preventDefault();}} onClick={()=>go(hit)}>
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{hit.title}</span>
                  {hit.detail && <span className="line-clamp-1 text-xs text-fg-secondary">{hit.detail}</span>}</span>
              </div>)}
            </div>;
          })}
        </div>
      ) : <p role="status" className="px-3 py-2 text-sm text-fg-secondary">
        {pending ? "Searching…" : term.length < 2 ? (peopleShortcut ? "Type at least two characters after @ to find people." : "Type at least two characters.")
          : matches?.failed ? "Search is temporarily unavailable."
          : (!project && (type==="article" || type==="commentary")) ? "Open a project to search its writing." : "No matches found."}
      </p>}
      {canOpenFull && <button type="button" onPointerDown={event=>{if(event.pointerType==="mouse")event.preventDefault();}} onClick={openFullSearch} className="flex min-h-11 w-full items-center gap-2 rounded-lg border-t border-border-subtle px-2 py-1.5 text-start text-sm font-medium text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><Search className="size-4 shrink-0" aria-hidden="true"/> See all Scripture results</button>}
      </div>}
      {navigation && <div id={`${id}-browser`} role="dialog" aria-labelledby={`${id}-title`} className={panel}>
        <ReaderBrowser chapters={numberedChapterIndex(chapters,numbering)} naming={naming} position={navigation} titleId={`${id}-title`}
          location={displayedBook && displayChapter ? {...displayedBook,chapter:displayChapter} : undefined}
          move={position => setBrowse({...position,pathname})} close={closeBrowser}
          select={async(book,number,verse,end)=>{const target=verse?chapterDestination(project,book,number,verse,end):numberedChapterDestination(project,book,number,numbering);if(target&&await confirmWorkspaceNavigation()){closeBrowser();navigate(target);}}}/>
      </div>}
    </form>
    {fullSearch?.destination===destination && <ScriptureSearchDialog initialQuery={fullSearch.query} project={project} naming={naming} chapters={chapters} onClose={closeFullSearch} onNavigate={()=>setFullSearch(null)}/>}
    </>
  );
}
