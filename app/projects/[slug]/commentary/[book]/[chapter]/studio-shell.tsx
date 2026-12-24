"use client";
import type { ProjectTranslationEditingStatus } from "@/lib/catalog-rights";
import type { ReaderProject } from "@/lib/project-passage";
import { StudioProjectTitle, StudioProjectSwitcher } from "@/app/components/studio-project-title";
import { PageBackChevron, pageBackControlClass } from "@/app/components/page-back-link";

import { ChevronLeft, ChevronRight, FilePenLine, FilePlus2, Files, FolderPlus } from "lucide-react";
import Link from "next/link";
import { GuardedWorkspaceLink, confirmWorkspaceNavigation } from "@/app/components/guarded-workspace-link";
import { Link2 } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { accountButtonClass } from "@/app/components/account-fields";
import { bindMobileStudioModal } from "@/app/components/mobile-studio-modal";
import { useOverlayScroll } from "@/app/components/use-overlay-scroll";
import { IntroPanel, type IntroPanelTab } from "./introductions/intro-panel";
import { readProjectVersePanel } from "./chapter-batch";
import {resolveCoverageColor,type ReaderCoveragePrefs} from "@/lib/reader-coverage";
import { CommentaryRefresh } from "./commentary-refresh";
import { PROJECT_READER_SELECTION, projectCreationHref } from "@/lib/project-passage";

export type ReaderSelection = { id: string; book: string; chapter: number; verse: number; title: string; translationEditing?: ProjectTranslationEditingStatus };
const query = "(max-width: 767px)";
const desktop = () => false;
function subscribe(cb: () => void) {
  const m = window.matchMedia(query);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}
const screen = () => window.matchMedia(query).matches;
export type IntroductionPanelData = { tabs:IntroPanelTab[]; initial?:string; canEdit:boolean; move:(id:number,delta:-1|1|null,target:number|null)=>Promise<{error?:string}>; remove:(id:number)=>Promise<{error?:string}> };
type ChapterRegistration = { panels:Record<string,ReactNode>; introductionPanel?:IntroductionPanelData };
const RegisterChapter = createContext<(key:string,value:ChapterRegistration)=>void>(()=>{});
export const useChapterRegistration = () => useContext(RegisterChapter);
const IntroNavigation = createContext<{
  open: (chapter: string, tab: string) => void;
  chapterActions: (chapter: string) => { addHref?: string; hasArticles: boolean };
}>({ open: () => {}, chapterActions: () => ({ hasArticles: false }) });
const FreshCommentary = createContext<Readonly<Record<string,number>>>({});
const Selection = createContext<{ selected: ReaderSelection | null; select: (passage: ReaderSelection) => void }>({ selected: null, select: () => {} });

export function StudioShell({ initial = null, reader, panels, project, projectIdentity, projectDirectory=[], resumeSlug=null, resumeHref=null, introductions, initialKey, focusCommentary, focusReply, reviewReturn }: {
  initial?: ReaderSelection | null; reader: ReactNode; panels?: Record<string, ReactNode>; project?: string;projectIdentity?:ReaderProject;projectDirectory?:readonly ReaderProject[];resumeSlug?:string|null;resumeHref?:string|null;
  focusCommentary?: string;focusReply?:number;reviewReturn?:string;
  introductions?:IntroductionPanelData; initialKey?:string;

}) {
  const [selected, setSelected] = useState(initial);
  const [visited, setVisited] = useState(() => new Set(initial ? [initial.id] : []));
  const [intro,setIntro]=useState<{chapter:string;tab:string}|null>(introductions?.initial?{chapter:initialKey??"",tab:introductions.initial}:null);
  const [adjacent,setAdjacent]=useState<Record<string,ChapterRegistration>>({});
  const registerChapter=useCallback((key:string,value:ChapterRegistration)=>setAdjacent(before=>({...before,[key]:value})),[]);
  const activeIntro=intro?(intro.chapter===initialKey?introductions:adjacent[intro.chapter]?.introductionPanel):undefined;
  const allPanels:Record<string,ReactNode>|undefined=panels?{...Object.assign({},...Object.values(adjacent).map(c=>c.panels)),...panels}:undefined;
  const [updatedPanels,setUpdatedPanels]=useState<Record<string,{baseline:ReactNode;panel:ReactNode;count?:number}>>({});
  const freshCommentary = Object.fromEntries(Object.entries(updatedPanels)
    .filter(([id, entry]) => entry.count !== undefined && entry.baseline === allPanels?.[id])
    .map(([id, entry]) => [id, entry.count!]));
  const panelRequests = useRef<Record<string,number>>({});
  async function reloadPanel(passage: ReaderSelection) {
    if (!project) return;
    const generation = (panelRequests.current[passage.id] ?? 0) + 1;
    panelRequests.current[passage.id] = generation;
    const result = await readProjectVersePanel({slug:project,book:passage.book,chapter:String(passage.chapter)},passage.id);
    if (panelRequests.current[passage.id] === generation && result) {
      setUpdatedPanels(before => ({...before,[passage.id]:{baseline:allPanels?.[passage.id],panel:result.panel,count:result.commentaryCount}}));
    }
  }
  const [open, setOpen] = useState(false);
  const [desktopOpen, setDesktopOpen] = useState(true);
  const mobile = useSyncExternalStore(subscribe, screen, desktop);
  const sheet = useRef<HTMLDialogElement>(null);
  const readerShell = useRef<HTMLDivElement>(null);
  const focusedReviewTarget=useRef<string|null>(null);
  const sheetReturn = useRef<{ url: string; y: number; key?: string; top?: number; focus: HTMLElement | null } | null>(null);
  const releaseScroll = useRef<(() => void) | null>(null);
  useEffect(() => () => releaseScroll.current?.(), []);
  const title = useId();
  useOverlayScroll(sheet, open);
  const panel = !selected ? <p className="text-sm text-fg-secondary">Select a verse to open commentary.</p> : allPanels ? Object.entries(allPanels).filter(([id]) => visited.has(id)).map(([id, content]) => (
    <div key={id} hidden={id !== selected?.id}>
      <CommentaryRefresh.Provider value={project && selected?.id === id ? () => reloadPanel(selected) : null}>
        <div className="grid min-w-0 gap-2">{(updatedPanels[id] && updatedPanels[id].baseline === content) ? updatedPanels[id].panel : content}</div>
      </CommentaryRefresh.Provider>
    </div>
  )) : (
    <div className="grid gap-3">
      <h2 className="font-display text-xl font-semibold">{selected.title} {selected.chapter}:{selected.verse}</h2>
      <p className="text-sm text-fg-secondary">{selected.translationEditing === "editable" ? "Start a project to write commentary and edit the translation." : selected.translationEditing === "read-only" ? "Start a project to write commentary. The reference translation is read-only." : "Start a project to write commentary. Translation editing is not yet available for this text."}</p>
      <Link href={projectCreationHref(selected)} onClick={() => sheet.current?.close()} className={`${accountButtonClass} w-fit`}>
        <FolderPlus aria-hidden="true" className="size-4" /> Create project
      </Link>
    </div>
  );

  const openPanel = useCallback(() => {
    const shell = readerShell.current;
    const dialog = sheet.current;
    if (!mobile || !shell || !dialog || dialog.open) return;
    releaseScroll.current?.();
    releaseScroll.current = null;
    const focus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const chapter = focus?.closest<HTMLElement>("[data-reader-key]");
    const anchor = { url: window.location.href, x: window.scrollX, y: window.scrollY };
    sheetReturn.current = {
      ...anchor, key: chapter?.dataset.readerKey,
      top: chapter?.getBoundingClientRect().top, focus,
    };
    // Freeze URL and continuation observers while the keyboard and modal
    // can resize/scroll the page behind this sheet.
    shell.setAttribute("data-studio-sheet-active", "");
    dialog.showModal();
    // Focus the non-action heading rather than the native dialog’s first button.
    // This keeps Back neutral on touch while keyboard Tab still reaches it.
    dialog.querySelector<HTMLElement>("[data-studio-sheet-heading]")?.focus({preventScroll:true});
    releaseScroll.current = bindMobileStudioModal(dialog, anchor);
    setOpen(true);
  }, [mobile, setOpen]);

  function onSheetClose() {
    if (sheet.current?.open) return;
    releaseScroll.current?.();
    releaseScroll.current = null;
    setOpen(false);
    const anchor = sheetReturn.current;
    const shell = readerShell.current;
    sheetReturn.current = null;
    requestAnimationFrame(() => {
      if (!shell?.isConnected || sheet.current?.open) return;
      if (anchor && window.location.href === anchor.url) {
        if (anchor.focus?.isConnected && shell.contains(anchor.focus)) anchor.focus.focus({ preventScroll: true });
        const chapter = anchor.key ? shell.querySelector<HTMLElement>(`[data-reader-key="${CSS.escape(anchor.key)}"]`) : null;
        const top = chapter && anchor.top !== undefined
          ? window.scrollY + chapter.getBoundingClientRect().top - anchor.top : anchor.y;
        if (Math.abs(top - window.scrollY) > 1) window.scrollTo({ top, behavior: "instant" });
      }
      // Ignore any scroll event emitted by the native focus restoration.
      requestAnimationFrame(() => { if (!sheet.current?.open) shell.removeAttribute("data-studio-sheet-active"); });
    });
  }
  function openIntro(chapter:string,tab:string) {
    setDesktopOpen(true);
    setIntro({chapter,tab});
    openPanel();
  }
  function select(passage: ReaderSelection) {
    setDesktopOpen(true);
    setIntro(null);
    setSelected(passage);
    window.dispatchEvent(new CustomEvent(PROJECT_READER_SELECTION, { detail: { ...passage, pathname: window.location.pathname, requested: new URLSearchParams(window.location.search).get("v") } }));
    setVisited(previous => previous.has(passage.id) ? previous : new Set([...previous, passage.id]));
    openPanel();
  }

  const focusedInitialId=initial?.id;
  useEffect(() => {
    if (!focusCommentary || !focusedInitialId) {focusedReviewTarget.current=null;return;}
    const key=`${focusedInitialId}:${focusCommentary}:${focusReply??""}`;
    if(focusedReviewTarget.current===key)return;
    let frame=0;
    let stopped=false;
    let focused:HTMLElement|null=null;
    const deadline=performance.now()+1500;
    const stop=()=>{
      stopped=true;
      focusedReviewTarget.current=key;
      cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown",stop,true);
      document.removeEventListener("keydown",stop,true);
    };
    // Explicit review navigation authorizes focusing its target, but any new
    // user input ends the focus handoff immediately.
    document.addEventListener("pointerdown",stop,true);
    document.addEventListener("keydown",stop,true);
    const advance=()=>{
      if(stopped)return;
      const anchor = "commentary-"+focusCommentary;
      const target = mobile
        ? sheet.current?.querySelector<HTMLElement>(`[id="${anchor}"]`)
        : readerShell.current?.querySelector<HTMLElement>(`aside [id="${anchor}"]`);
      if(target){
        if(mobile)openPanel();
        if(!focusReply){target.scrollIntoView({block:"nearest"});stop();return;}
        const thread=target.querySelector<HTMLDetailsElement>("details[data-commentary-thread]");
        const reply=thread?.querySelector<HTMLElement>(`[data-commentary-reply="${focusReply}"]`);
        if(thread&&reply){
          const active=document.activeElement;
          // Do not override focus already moved to another interactive element.
          if(focused&&active!==focused&&active!==document.body&&active!==document.documentElement){stop();return;}
          if(reply!==focused){
            thread.open=true;
            const archived=reply.closest<HTMLDetailsElement>("details[data-resolved-reply-branch]");
            if(archived)archived.open=true;
            reply.scrollIntoView({block:"center"});
            reply.focus({preventScroll:true});
            focused=reply;
          }else if(active===document.body||active===document.documentElement){
            // Route focus restoration may happen several frames after the
            // reply is rendered, especially under streaming or CPU pressure.
            reply.focus({preventScroll:true});
          }
        }
      }
      if(performance.now()<deadline)frame=requestAnimationFrame(advance);
      else {
        if(!focused&&target?.isConnected)target.scrollIntoView({block:"nearest"});
        stop();
      }
    };
    frame=requestAnimationFrame(advance);
    return ()=>{
      stopped=true;cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown",stop,true);
      document.removeEventListener("keydown",stop,true);
    };
  },[focusCommentary,focusReply,focusedInitialId,mobile,openPanel]);

  useEffect(() => {
    if (!mobile && sheet.current?.open) sheet.current.close();
    if (!mobile || !introductions?.initial) return;
    const frame=requestAnimationFrame(openPanel);
    return ()=>cancelAnimationFrame(frame);
  }, [mobile,introductions?.initial,openPanel]);

  useEffect(() => {
    // A dialog can restore focus with :focus-visible after a tap, notably on iOS.
    const usePointer = () => readerShell.current?.setAttribute("data-verse-input", "pointer");
    const useKeyboard = () => readerShell.current?.removeAttribute("data-verse-input");
    document.addEventListener("pointerdown", usePointer, true);
    document.addEventListener("keydown", useKeyboard, true);
    return () => {
      document.removeEventListener("pointerdown", usePointer, true);
      document.removeEventListener("keydown", useKeyboard, true);
    };
  }, []);

  const heading = intro ? "Articles" : "Commentary";
  const desktopPaneName = intro ? "articles" : "commentary";
  const titleContent = <><FilePenLine aria-hidden="true" className="size-4" /> {heading}</>;
  const contents = <><div hidden={Boolean(intro)}>{panel}</div>
    {intro && activeIntro && <IntroPanel tabs={activeIntro.tabs} current={intro.tab} onSelect={tab=>setIntro({chapter:intro.chapter,tab})} onNavigate={mobile ? () => sheet.current?.close() : undefined} canEdit={activeIntro.canEdit} move={activeIntro.move} remove={activeIntro.remove}/>}
  </>;
  function chapterActions(chapter: string) {
    const data = chapter === initialKey ? introductions : adjacent[chapter]?.introductionPanel;
    const group = data?.tabs.find(tab => tab.kind === "chapter")?.entries[0];
    return { addHref: data?.canEdit ? group?.add : undefined, hasArticles: Boolean(group?.articles.length) };
  }

  return (
    <StudioProjectTitle.Provider value={projectIdentity?{selected:projectIdentity,projects:projectDirectory,resumeSlug,resumeHref}:undefined}><RegisterChapter.Provider value={registerChapter}><IntroNavigation.Provider value={{ open: openIntro, chapterActions }}><Selection.Provider value={{ selected, select }}>
      <div ref={readerShell} data-reader-workspace data-project-panel-open={project && desktopOpen ? "true" : undefined} className={`grid w-full min-w-0 grid-cols-1 items-start md:gap-3 lg:gap-5 ${project || selected ? (desktopOpen ? "md:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]" : "md:grid-cols-[minmax(0,1fr)_3.75rem]") : ""}`}>
        <section aria-label="Scripture reader" className="min-w-0"><FreshCommentary.Provider value={freshCommentary}>{reader}</FreshCommentary.Provider></section>
        {!mobile && (project || selected) && (
          <aside aria-label={`${heading} panel`} className={`studio-commentary-surface hidden min-w-0 self-start md:sticky md:top-[calc(var(--site-header-height,5rem)+1rem)] md:me-4 md:block md:max-h-[calc(100dvh-var(--site-header-height,5rem)-2rem)] md:overflow-y-auto md:overscroll-contain ${desktopOpen ? "rounded-3xl bg-md-surface-container" : ""}`}>
            <div className={desktopOpen ? "grid gap-2 p-3 lg:p-4" : ""}>
              <div className={`flex items-center justify-between gap-2 ${desktopOpen ? "border-b border-border-strong pb-2" : ""}`}>
                <div className="flex min-w-0 items-center gap-1">{desktopOpen&&reviewReturn&&<GuardedWorkspaceLink href={reviewReturn} prefetch={false} aria-label="Return to review queue" title="Return to review queue" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><ChevronLeft className="size-5 rtl:rotate-180" aria-hidden="true"/></GuardedWorkspaceLink>}<h2 className={desktopOpen ? "flex items-center gap-2 text-sm font-semibold" : "sr-only"}>{titleContent}</h2></div>
                <button type="button" aria-label={`${desktopOpen ? "Hide" : "Show"} ${desktopPaneName}`}
                  aria-expanded={desktopOpen} aria-controls={`${title}-desktop-pane`}
                  title={`${desktopOpen ? "Hide" : "Show"} ${desktopPaneName}`}
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-md-secondary-container text-md-on-secondary-container hover:bg-md-surface-high hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring"
                  onClick={()=>setDesktopOpen(previous=>!previous)}>
                  {desktopOpen ? <ChevronRight aria-hidden="true" className="size-5 rtl:rotate-180" /> : <ChevronLeft aria-hidden="true" className="size-5 rtl:rotate-180" />}
                </button>
              </div>
              <div id={`${title}-desktop-pane`} hidden={!desktopOpen}>{contents}</div>
            </div>
          </aside>
        )}
        <dialog ref={sheet} aria-labelledby={title} onClose={onSheetClose} onCancel={event=>{if(event.currentTarget.querySelector("[data-dx-commentary-editor=true][aria-busy=true], [data-dx-commentary-editor=true][data-dx-authoring-dirty=true]")&&!confirmWorkspaceNavigation())event.preventDefault();}}
          onClick={(e) => { if (e.target === e.currentTarget && (!e.currentTarget.querySelector("[data-dx-commentary-editor=true]")||confirmWorkspaceNavigation())) sheet.current?.close(); }}
          className="studio-commentary-surface studio-commentary-sheet fixed right-0 left-auto m-0 max-h-none w-[min(100%,30rem)] max-w-full overflow-y-auto overscroll-contain rounded-s-3xl bg-md-dialog p-0 text-fg-primary shadow-xl backdrop:bg-scrim/45 md:hidden">
          {mobile && <div className="grid min-h-full content-start gap-2">
            <div className="sticky top-0 z-10 grid gap-0 bg-md-dialog px-3 py-2"><div className="flex items-center gap-2">
              <h2 id={title} data-studio-sheet-heading tabIndex={-1} autoFocus className="order-2 min-w-0 flex-1 inline-flex items-center gap-2 font-semibold outline-none">{titleContent}</h2>
              {reviewReturn?<GuardedWorkspaceLink href={reviewReturn} prefetch={false} aria-label="Return to review queue" title="Return to review queue" onNavigate={()=>sheet.current?.close()} className={`order-1 ${pageBackControlClass}`}><PageBackChevron/></GuardedWorkspaceLink>:<button type="button" aria-label="Back to reader" title="Back to reader" onClick={() => {if(!sheet.current?.querySelector("[data-dx-commentary-editor=true]")||confirmWorkspaceNavigation())sheet.current?.close();}} className={`order-1 ${pageBackControlClass}`}><PageBackChevron /></button>}
              {projectIdentity&&<div data-studio-project-context className="order-3 shrink-0"><StudioProjectSwitcher compact/></div>}
              </div>
            </div>
            <div className="grid gap-2 px-3 pb-[max(1rem,env(safe-area-inset-bottom))]">{contents}</div>
          </div>}
        </dialog>
      </div>
    </Selection.Provider></IntroNavigation.Provider></RegisterChapter.Provider></StudioProjectTitle.Provider>
  );
}

const chapterArticleAction = "inline-flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-md-surface-high hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

export function ChapterArticleActions({ chapter, label }: { chapter: string; label: string }) {
  const { open, chapterActions } = useContext(IntroNavigation);
  const { addHref, hasArticles } = chapterActions(chapter);
  if (!addHref && !hasArticles) return null;
  const listLabel = `Articles for ${label}`;
  const addLabel = `Add article to ${label}`;
  return <div className="ms-auto flex shrink-0 items-center">
    {hasArticles && <button type="button" data-introduction-trigger={chapter}
      aria-label={listLabel} title={listLabel} onClick={() => open(chapter, "chapter")} className={`${chapterArticleAction} scroll-mt-24 text-fg-secondary`}>
      <Files aria-hidden="true" className="size-5" strokeWidth={1.75} />
    </button>}
    {addHref && <GuardedWorkspaceLink href={addHref} prefetch={false}
      aria-label={addLabel} title={addLabel} className={`${chapterArticleAction} text-md-primary`}>
      <FilePlus2 aria-hidden="true" className="size-5" strokeWidth={1.75} />
    </GuardedWorkspaceLink>}
  </div>;
}

export function VerseCard({ passage, marked, children, displayLabel, permalink, resumeAnchor, coverage, commentaryCount=0, translated=false }: { coverage?:ReaderCoveragePrefs; commentaryCount?:number; translated?:boolean; resumeAnchor?: string; passage: ReaderSelection; displayLabel?: string; permalink?: string; marked: boolean; children: ReactNode }) {
  const selection = useContext(Selection);
  const active = selection.selected?.id === passage.id;
  const hasCommentary = (useContext(FreshCommentary)[passage.id] ?? commentaryCount) > 0;
  const trigger = useRef<HTMLButtonElement>(null);
  return <article id={passage.id} data-studio-verse-card aria-labelledby={`${passage.id}-commentary-trigger`}
    className={`relative scroll-mt-[calc(var(--site-header-height,7.5625rem)+4.5rem)] md:scroll-mt-[calc(var(--site-header-height,4.3125rem)+4.5rem)] cursor-pointer py-4 ${active || (marked && !selection.selected) ? "bg-highlight-selection" : ""}`}
    onClick={event => {
      const target = event.target;
      if (!(target instanceof Element) || target.closest("a, button, input, select, textarea, label, summary, form, [role=button], [contenteditable], [data-verse-action]")) return;
      if (window.getSelection()?.toString()) return;
      trigger.current?.focus({ preventScroll: true });
      selection.select(passage);
    }}>
    {coverage?.showCommentary && hasCommentary && <span data-verse-coverage="commentary" data-coverage-color={resolveCoverageColor("commentary",coverage.commentaryColor)} className="dx-verse-coverage-rail dx-verse-coverage-commentary" role="note" aria-label="Commentary present" title="Commentary present"/>}
    {coverage?.showTranslation && translated && <span data-verse-coverage="translation" data-edited-translation data-coverage-color={resolveCoverageColor("translation",coverage.translationColor)} className="dx-verse-coverage-rail dx-verse-coverage-translation" role="note" aria-label="Edited translation" title="Saved project translation edit"/>}
    <span id={resumeAnchor} aria-hidden="true" className="relative -top-4 block h-0 scroll-mt-[calc(var(--site-header-height,7.5625rem)+4.5rem)] md:scroll-mt-[calc(var(--site-header-height,4.3125rem)+4.5rem)]" />
    <div className="relative">
      <button ref={trigger} id={`${passage.id}-commentary-trigger`} type="button" aria-pressed={active}
        aria-label={`Open commentary for ${passage.title} ${displayLabel ?? `${passage.chapter}:${passage.verse}`}`}
        className="verse-commentary-trigger absolute start-0 top-0 inline-flex min-h-11 w-12 items-start justify-start rounded-xl pt-1 ps-1 text-start font-mono text-[11px] leading-[1.2] text-fg-secondary"
        onClick={() => selection.select(passage)}>
        {displayLabel ?? passage.verse}
      </button>
      {permalink && <Link href={permalink} prefetch={false}
        aria-label={`Permalink for ${passage.title} ${passage.chapter}:${passage.verse}`} title="Open verse permalink"
        className="absolute end-0 top-0 inline-flex size-11 items-center justify-center rounded-full text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">
        <Link2 aria-hidden="true" className="size-4"/>
      </Link>}
      <div className={`min-w-0 ps-14 ${permalink ? "pe-12" : ""}`}>{children}</div>
    </div>
  </article>;
}
