"use client";

import { revealReply } from "@/app/components/reply-sections";
import {semanticIcons} from "@/app/components/semantic-icons";
import { actionButtonClass } from "@/app/components/action-button";
import type { ProjectTranslationEditingStatus } from "@/lib/catalog-rights";
import type { ReaderProject } from "@/lib/project-passage";
import { StudioProjectTitle, StudioProjectSwitcher } from "@/app/components/studio-project-title";
import { ExpandCollapse } from "@/app/components/expand-collapse";
import { PageBackChevron, pageBackControlClass } from "@/app/components/page-back-link";

import { ChevronLeft, History, MessageSquare, FolderPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ContextProps, useWorkspaceProject } from "@/app/components/workspace-project-context";
import { GuardedWorkspaceLink, useWorkspaceNavigation } from "@/app/components/guarded-workspace-link";
import { Link2 } from "lucide-react";
import { createContext, startTransition, useCallback, useContext, useDeferredValue, useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { accountButtonClass } from "@/app/components/account-fields";
import { bindMobileStudioModal, type MobileStudioModal } from "@/app/components/mobile-studio-modal";
import { useOverlayScroll } from "@/app/components/use-overlay-scroll";
import { IntroPanel, type IntroPanelTab } from "./introductions/intro-panel";
import { readProjectVersePanel } from "./chapter-batch";
import {resolveCoverageColor,readerAttentionState,type ReaderCoveragePrefs,type VerseAttention} from "@/lib/reader-coverage";
import { VerseResearchTab } from "./verse-research-tab";
import { GuestDraftsWaiting, GuestImport } from "./guest-import";
import { GuestWriting, useGuestUnsaved } from "./guest-writing";
import type { RelatedCollection } from "@/lib/related-passage-collection";
import { NotebookTab, useNoteDraft } from "./notebook-tab";
import { holdVerse } from "@/lib/hold-verse";
import { SheetHandle, useSheetStop } from "./sheet-handle";
import { StudyView, type Study, type StudyLink } from "./study-view";
import { PanelTabs, usePanelOpen, usePanelTab, usePanes, type MiddleKind, type PanelTab } from "./panel-tabs";
import { MiddlePane } from "./middle-pane";
import { ReaderViewContext, type ReaderView } from "./view-menu";
import { Skeleton } from "@/app/components/skeleton";
import { StatusNotice } from "@/app/components/status-notice";
import type { ReaderNaming } from "@/lib/reader-names";
import { PaneDivider } from "@/app/components/pane-divider";
import { ReaderReceipts,useConfirmedCommentaryReads } from "./reader-receipts-client";
import { CommentaryRefresh } from "./commentary-refresh";
import {panelOverrideApplies,panelRefreshDisposition,prunePanelOverrides,clearPanelOverride} from "@/lib/commentary-panel-snapshot";
import { PROJECT_READER_SELECTION, projectCreationHref, projectPassageHref, projectCommentaryHref } from "@/lib/project-passage";

export type ReaderSelection = { id: string; book: string; chapter: number; verse: number; title: string; translationEditing?: ProjectTranslationEditingStatus };
const query = "(max-width: 767px)";
const desktop = () => false;
function subscribe(cb: () => void) {
  const m = window.matchMedia(query);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}
const screen = () => window.matchMedia(query).matches;
export type IntroductionPanelData = { /** Version history for this chapter, for editors while project tools are on. */ history?:string; tabs:IntroPanelTab[]; initial?:string; canEdit:boolean; move:(id:number,delta:-1|1|null,target:number|null)=>Promise<{error?:string}>; place:(id:number,atEnd:boolean)=>Promise<{error?:string}>; remove:(id:number)=>Promise<{error?:string}> };
type ChapterRegistration = { panels:Record<string,ReactNode>; panelRevisions:Record<string,string>; introductionPanel?:IntroductionPanelData };
const RegisterChapter = createContext<(key:string,value:ChapterRegistration)=>void>(()=>{});
export const useChapterRegistration = () => useContext(RegisterChapter);
const IntroNavigation = createContext<{
  open: (chapter: string, tab: string) => void;
  chapterActions: (chapter: string) => { available: boolean; history?: string };
}>({ open: () => {}, chapterActions: () => ({ available: false }) });
const FreshCommentary = createContext<Readonly<Record<string,{count?:number;attention?:VerseAttention}>>>({});
const Selection = createContext<{ selected: ReaderSelection | null; select: (passage: ReaderSelection) => void }>({ selected: null, select: () => {} });
/** Verses that belong to the place or event opened in the middle pane, by their full address. */
const Linked = createContext<{ name: string; ids: ReadonlySet<string> } | null>(null);
/** The verse whose commentary is open, for passages shown outside the reader (AUS-302). */
export const useReaderSelection = () => useContext(Selection);

export function StudioShell({ initial = null, reader, panels, panelRevisions, project, projectIdentity, projectDirectory=[], resumeSlug=null, resumeHref=null, introductions, initialKey, focusCommentary, focusReply, reviewReturn, publicContext, autoOpenCommentary=false,receiptAccount, notebook, guestDrafts=false, importProject, researchScope, naming, pair=false, readPanel=readProjectVersePanel }: {
  receiptAccount?:string; naming:ReaderNaming; /** The text is already two passages, so there is no middle pane. */ pair?:boolean;
  /** Given by a page outside the reader, so that the panel's parts belong to that page too. */ readPanel?:typeof readProjectVersePanel;
  /** The signed-in account, which has private notes. */ notebook?:string;
  /** Writing kept in this browser: a guest writes it, an account can bring it in. */ guestDrafts?:boolean; /** The reader’s own project. */ importProject?:number;
  /** The scriptures of the project’s or the reader’s religion, for related passages. */ researchScope?:RelatedCollection;
  initial?: ReaderSelection | null; reader: ReactNode; panels?: Record<string, ReactNode>; panelRevisions?:Record<string,string>; project?: string;projectIdentity?:ReaderProject;projectDirectory?:readonly ReaderProject[];resumeSlug?:string|null;resumeHref?:string|null;
  focusCommentary?: string;focusReply?:number;reviewReturn?:string; publicContext?:ContextProps; autoOpenCommentary?:boolean;
  introductions?:IntroductionPanelData; initialKey?:string;

}) {
  const confirmWorkspaceNavigation=useWorkspaceNavigation();
  const router=useRouter();
  const publicWorkspace=useWorkspaceProject(publicContext??{projects:[],resumeSlug:null,resumeHref:null,storageKey:"",initialPath:"/"});
  const publicProject=publicContext&&publicWorkspace.selected;
  const autoOpened=useRef(false),viewSelected=useRef(false);
  const [selected, setSelected] = useState(initial);
  const [visited, setVisited] = useState(() => new Set(initial ? [initial.id] : []));
  const [intro,setIntro]=useState<{chapter:string;tab:string}|null>(introductions?.initial?{chapter:initialKey??"",tab:introductions.initial}:null);
  const [adjacent,setAdjacent]=useState<Record<string,ChapterRegistration>>({});
  const registerChapter=useCallback((key:string,value:ChapterRegistration)=>setAdjacent(before=>({...before,[key]:value})),[]);
  const activeIntro=intro?(intro.chapter===initialKey?introductions:adjacent[intro.chapter]?.introductionPanel):undefined;
  // Verses chosen in another passage bring their own panel, with the same permissions as opening the chapter (AUS-302).
  const [borrowed,setBorrowed]=useState<Record<string,{panel:ReactNode;revision:string}|"loading"|"failed">>({});
  const borrowedPanels=Object.entries(borrowed).flatMap(([id,entry])=>typeof entry==="string"?[]:[[id,entry] as const]);
  const allPanels:Record<string,ReactNode>|undefined=panels?{...Object.fromEntries(borrowedPanels.map(([id,entry])=>[id,entry.panel])),...Object.assign({},...Object.values(adjacent).map(c=>c.panels)),...panels}:undefined;
  const allRevisions=useMemo(()=>({...Object.fromEntries(Object.entries(borrowed).flatMap(([id,entry])=>typeof entry==="string"?[]:[[id,entry.revision]])),...Object.assign({},...Object.values(adjacent).map(c=>c.panelRevisions)),...panelRevisions}),[adjacent,panelRevisions,borrowed]);
  type PanelUpdate={baseline:string;revision:string;panel:ReactNode;count?:number;attention?:VerseAttention};
  const [updatedPanels,setUpdatedPanels]=useState<Record<string,PanelUpdate>>({});
  // Discard superseded overrides before rendering children. This guarded
  // state adjustment converges in one render and prevents an older revision
  // that later reappears from reviving a previous save.
  const activeOverrides=prunePanelOverrides(updatedPanels,allRevisions);
  if(activeOverrides!==updatedPanels)setUpdatedPanels(activeOverrides);
  const applies=(id:string,entry:PanelUpdate)=>panelOverrideApplies(entry,allRevisions[id]);
  const freshCommentary=Object.fromEntries(Object.entries(activeOverrides)
    .filter(([id,entry])=>entry.count!==undefined&&applies(id,entry))
    .map(([id,entry])=>[id,{count:entry.count,attention:entry.attention}]));
  const panelRequests=useRef<Record<string,number>>({});
  const latestRevisions=useRef(allRevisions);
  useLayoutEffect(()=>{latestRevisions.current=allRevisions;},[allRevisions]);
  async function borrow(passage:ReaderSelection){
    if(!project||allPanels&&Object.hasOwn(allPanels,passage.id)||borrowed[passage.id]==="loading")return;
    setBorrowed(before=>({...before,[passage.id]:"loading"}));
    const result=await readPanel({slug:project,book:passage.book,chapter:String(passage.chapter)},passage.id).catch(()=>null);
    startTransition(()=>setBorrowed(before=>({...before,[passage.id]:result?.revision?{panel:result.panel,revision:result.revision}:"failed"})));
  }
  async function reloadPanel(passage: ReaderSelection, pageRefreshed = false) {
    if (!project || (pageRefreshed && panels && Object.hasOwn(panels, passage.id))) return;
    const baseline=latestRevisions.current[passage.id];
    const generation=(panelRequests.current[passage.id]??0)+1;
    panelRequests.current[passage.id]=generation;
    const result=await readPanel({slug:project,book:passage.book,chapter:String(passage.chapter)},passage.id);
    if(!result||!baseline||!result.revision)throw new Error("Commentary panel unavailable");
    if(panelRequests.current[passage.id]!==generation)return;
    const disposition=panelRefreshDisposition(baseline,latestRevisions.current[passage.id],result.revision);
    if(disposition==="authoritative"){
      setUpdatedPanels(before=>panelRequests.current[passage.id]===generation?clearPanelOverride(before,passage.id):before);
      return;
    }
    if(disposition==="stale")throw new Error("Commentary changed while refreshing");
    // A streamed RSC refresh can recreate the old React element, but only a
    // genuinely changed content/permission revision supersedes our fresh data.
    startTransition(()=>setUpdatedPanels(before=>
      panelRequests.current[passage.id]===generation&&latestRevisions.current[passage.id]===baseline
      ?{...before,[passage.id]:{baseline,revision:result.revision,panel:result.panel,count:result.commentaryCount,attention:result.attention}}:before));
  }
  const [open, setOpen] = useState(false), guest = guestDrafts && !project && !publicContext, keepsNotes = Boolean(notebook) || guest;
  const mobile = useSyncExternalStore(subscribe, screen, desktop);
  // The map or timeline covers the text; the text stays mounted under it, unmoved. It belongs to the verse and the layout it was opened in.
  const [opened, setOpened] = useState<{ study: Study; verse: string; mobile: boolean; /** The text behind keeps its width, so its lines and its place stay. */ width?: number } | null>(null), study = opened && opened.verse === selected?.id && opened.mobile === mobile ? opened.study : null;
  // Meanwhile the panel is a narrow strip with the verse and a place for notes. Its own tab leaves the usual one alone (AUS-235).
  const covering = Boolean(study) && !mobile, [stripTab, setStripTab] = useState<PanelTab>("commentary"), [dock, setDock] = useState<HTMLElement | null>(null);
  // A link that asks for commentary shows it, whichever tab was used last.
  const [asked, setAsked] = useState<PanelTab | null>(focusCommentary || autoOpenCommentary ? "commentary" : null), [lastTab, keepTab] = usePanelTab(), { room: wide, three, kind: middleKind, setThree, setKind } = usePanes(), room = wide && !pair, panes = three && !pair, apart = panes && !covering, usual = asked ?? lastTab, wanted = covering ? stripTab : usual, tab = wanted === "notes" && !notebook && !guest || apart ? "commentary" : wanted, accountDraft = useNoteDraft(notebook), guestDraft = useGuestUnsaved(), noteDraft = accountDraft || guest && guestDraft, tabsId = useId();
  // A link to commentary, an article or a review opens the panel without changing what this device keeps.
  const [keptOpen, keepOpen] = usePanelOpen(), [arrived, setArrived] = useState(Boolean(focusCommentary || autoOpenCommentary || reviewReturn || introductions?.initial)), desktopOpen = keptOpen || arrived || covering;
  // Writing, an article, a map or a review takes the whole phone; reading beside the verse needs half.
  const [keptStop, keepStop] = useSheetStop(), [writing, setWriting] = useState(false), whole = Boolean(study || intro || reviewReturn || focusCommentary), stop = whole || writing ? "full" : keptStop;
  const setDesktopOpen = (next: boolean) => { setArrived(false); keepOpen(next); };
  // Beside the text, the selection paints first and a new verse’s panel mounts right after.
  // In the phone sheet the panel is all there is to see, so it mounts with the tap.
  const deferred = useDeferredValue(visited), mounted = mobile ? visited : deferred;
  const sheet = useRef<HTMLDialogElement>(null);
  const readerShell = useRef<HTMLDivElement>(null);
  const focusedReviewTarget=useRef<string|null>(null);
  const sheetReturn = useRef<{ url: string; y: number; key?: string; top?: number; focus: HTMLElement | null } | null>(null);
  const behind = useRef<MobileStudioModal | null>(null);
  useEffect(() => () => { behind.current?.release(); }, []);
  // Next keeps a page you leave in the document, hidden. A sheet left open there still blocks every tap.
  // Not a layout effect: those also clean up while the page waits for a reloaded panel, and would close it mid-reply.
  useEffect(() => {
    const dialog = sheet.current;
    return () => { if (dialog?.open) dialog.close(); };
  }, []);
  const title = useId();
  useOverlayScroll(sheet, open);
  const loan = selected && project ? borrowed[selected.id] : undefined;
  const panel = guest ? <GuestWriting kind="commentary" passage={selected}/> : !selected ? <p className="text-sm text-fg-secondary">Select a verse to open commentary.</p> : allPanels ? <>{loan==="loading"&&!Object.hasOwn(allPanels,selected.id)&&<div aria-busy="true" className="grid gap-2"><h2 className="font-display text-xl font-semibold">{selected.title} {selected.chapter}:{selected.verse}</h2><Skeleton className="h-11 w-full"/><Skeleton className="h-24 w-full"/></div>}{loan==="failed"&&!Object.hasOwn(allPanels,selected.id)&&<StatusNotice tone="error" retry={()=>void borrow(selected)}>Commentary on {selected.title} {selected.chapter}:{selected.verse} could not be opened.</StatusNotice>}{Object.entries(allPanels).filter(([id]) => mounted.has(id)).map(([id, content]) => (
    <div key={id} hidden={id !== selected?.id}>
      <CommentaryRefresh.Provider value={project && selected?.id === id ? pageRefreshed => reloadPanel(selected, pageRefreshed) : null}>
        <div className="grid min-w-0 gap-2">{(activeOverrides[id] && applies(id,activeOverrides[id])) ? activeOverrides[id].panel : content}</div>
      </CommentaryRefresh.Provider>
    </div>
  ))}</> : (
    <div className="grid gap-3">
      <h2 className="font-display text-xl font-semibold">{selected.title} {selected.chapter}:{selected.verse}</h2>
      {publicProject ? <><p className="text-sm text-fg-secondary">Open this verse in <bdi>{publicProject.title}</bdi> to view or write commentary.</p>
      <Link href={projectCommentaryHref(publicProject.slug,selected.book,selected.chapter,selected.verse)} onClick={()=>sheet.current?.close()} className={`${accountButtonClass} w-fit`}>Open in project</Link></> : <><p className="text-sm text-fg-secondary">{selected.translationEditing === "editable" ? "Start a project to write commentary and edit the translation." : selected.translationEditing === "read-only" ? "Start a project to write commentary. The reference translation is read-only." : "Start a project to write commentary. Translation editing is not yet available for this text."}</p>
      <Link href={projectCreationHref({...selected,openCommentary:autoOpenCommentary})} onClick={() => sheet.current?.close()} className={`${accountButtonClass} w-fit`}>
        <FolderPlus aria-hidden="true" className="size-4" /> Create project
      </Link>{guestDrafts && <GuestDraftsWaiting/>}</>}
    </div>
  );

  /** The chosen verse moves up when the panel would cover it. */
  const showVerse = useCallback(() => {
    const dialog = sheet.current, card = readerShell.current?.querySelector(".verse-commentary-trigger[aria-pressed=true]")?.closest("[data-studio-verse-card]") ?? readerShell.current?.querySelector(".verse-commentary-trigger:focus")?.closest("[data-studio-verse-card]");
    if (!dialog || !card || dialog.dataset.sheetStop !== "half") return;
    const box = card.getBoundingClientRect(), view = window.visualViewport, edge = (view?.offsetTop ?? 0) + (view?.height ?? innerHeight) * .42 - 12;
    // The chapter row stays at the top of the screen, over the text.
    const top = Math.max(12, ...[...readerShell.current?.querySelectorAll("[data-reader-sticky-header]") ?? []].map(row => row.getBoundingClientRect().bottom));
    if (box.top >= top && box.bottom <= edge) return;
    behind.current?.move(box.top - Math.max(top, Math.min(edge - box.height, top + 60)));
  }, []);
  const openPanel = useCallback(() => {
    const shell = readerShell.current;
    const dialog = sheet.current;
    // Ask the screen, not the last render: a tap right after loading still sees the server’s desktop guess and would do nothing.
    if (!screen() || !shell || !dialog || dialog.open) return;
    behind.current?.release();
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
    // Before the dialog opens, so the page restyles once for both instead of once for each.
    behind.current = bindMobileStudioModal(dialog, anchor);
    dialog.showModal();
    // Focus the non-action heading rather than the native dialog’s first button.
    // This keeps Back neutral on touch while keyboard Tab still reaches it.
    dialog.querySelector<HTMLElement>("[data-studio-sheet-heading]")?.focus({preventScroll:true});
    setOpen(true);
  }, [setOpen]);

  // Half open, the text above scrolls and goes on into the next chapter. Under the whole panel, or the keyboard, it holds still.
  useLayoutEffect(() => {
    if (!open) return;
    const half = stop === "half";
    document.documentElement.toggleAttribute("data-studio-reader-above", half);
    behind.current?.hold(!half);
    readerShell.current?.toggleAttribute("data-studio-sheet-active", !half);
    if (half) showVerse();
    return () => { document.documentElement.removeAttribute("data-studio-reader-above"); };
  }, [open, stop, showVerse]);
  useEffect(()=>{
    if(autoOpenCommentary&&initial&&!autoOpened.current){autoOpened.current=true;openPanel();}
  },[autoOpenCommentary,initial,openPanel]);

  function onSheetClose() {
    if (sheet.current?.open) return;
    // The address and the chapters around wait until the focus is back in place.
    readerShell.current?.setAttribute("data-studio-sheet-active", "");
    const scrolled = behind.current?.release();
    behind.current = null;
    setOpen(false); setWriting(false);
    const anchor = sheetReturn.current;
    const shell = readerShell.current;
    sheetReturn.current = null;
    studyReturn.current = null; setOpened(null);
    requestAnimationFrame(() => {
      if (!shell?.isConnected || sheet.current?.open) return;
      // A page left behind must not move the one now showing.
      if (!shell.getClientRects().length) { shell.removeAttribute("data-studio-sheet-active"); return; }
      if (anchor && (scrolled || window.location.href === anchor.url)) {
        if (anchor.focus?.isConnected && shell.contains(anchor.focus)) anchor.focus.focus({ preventScroll: true });
        const chapter = anchor.key ? shell.querySelector<HTMLElement>(`[data-reader-key="${CSS.escape(anchor.key)}"]`) : null;
        const top = chapter && anchor.top !== undefined
          ? window.scrollY + chapter.getBoundingClientRect().top - anchor.top : anchor.y;
        // Someone who scrolled on above the panel stays where they got to.
        if (!scrolled && Math.abs(top - window.scrollY) > 1) window.scrollTo({ top, behavior: "instant" });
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
    if(!project&&publicProject){
      router.push(projectCommentaryHref(publicProject.slug,passage.book,passage.chapter,passage.verse));return;
    }
    const show=()=>{setDesktopOpen(true);setIntro(null);setSelected(passage);};
    // Beside the text, the first choice opens the panel and narrows the text; the verse stays under the pointer.
    if(screen())show();else holdVerse(readerShell.current,show,passage.id);
    window.dispatchEvent(new CustomEvent(PROJECT_READER_SELECTION, { detail: { ...passage, pathname: window.location.pathname, requested: new URLSearchParams(window.location.search).get("v") } }));
    setVisited(previous => previous.has(passage.id) ? previous : new Set([...previous, passage.id]));
    openPanel();
  }

  /** A verse in another passage: the text on the left, its address and the saved place stay. */
  function selectElsewhere(passage: ReaderSelection) {
    if(!project&&publicProject){router.push(projectCommentaryHref(publicProject.slug,passage.book,passage.chapter,passage.verse));return;}
    const show=()=>{setDesktopOpen(true);setIntro(null);setSelected(passage);};
    if(screen())show();else holdVerse(readerShell.current,show);
    setVisited(previous => previous.has(passage.id) ? previous : new Set([...previous, passage.id]));
    void borrow(passage);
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
        const thread=target.querySelector<HTMLElement>("[data-commentary-thread]");
        const reply=thread?.querySelector<HTMLElement>(`[data-commentary-reply="${focusReply}"]`);
        if(thread&&reply){
          const active=document.activeElement;
          // Do not override focus already moved to another interactive element.
          if(focused&&active!==focused&&active!==document.body&&active!==document.documentElement){stop();return;}
          // The list opens first; the next frame can focus the reply in it.
          if(reply!==focused&&revealReply(reply)){
            reply.scrollIntoView({block:"center"});
            reply.focus({preventScroll:true});
            focused=reply;
          }else if(reply===focused&&(active===document.body||active===document.documentElement)){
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
    if (!screen() && sheet.current?.open) sheet.current.close();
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

  const studyReturn = useRef<{ focus: Element | null; verse: string; top?: number; y: number; panelY: number; sheetY: number } | null>(null);
  const [askedStudy, setAskedStudy] = useState<{ study: Study; verse: string } | null>(null);
  const [link, setLink] = useState<StudyLink | null>(null), chapterStart = selected?.id.slice(0, selected.id.lastIndexOf(".") + 1) ?? "";
  const linked = useMemo(() => link && { name: link.name, ids: new Set(link.verses.map(verse => chapterStart + verse)) }, [link, chapterStart]);
  const panelBox = () => readerShell.current?.querySelector<HTMLElement>(":scope > [data-studio-panel]");
  function openStudy(next: Study, large = false) {
    if (apart && !large && selected) { setAskedStudy({ study: next, verse: selected.id }); setKind(next.kind); return; }
    const card = selected && document.getElementById(selected.id);
    studyReturn.current ??= { focus: document.activeElement, verse: selected?.id ?? "", top: card?.getBoundingClientRect().top, y: window.scrollY, panelY: panelBox()?.scrollTop ?? 0, sheetY: sheet.current?.scrollTop ?? 0 };
    if (!selected) return;
    if (!covering) setStripTab(keepsNotes ? "notes" : "commentary");
    setOpened({ study: next, verse: selected.id, mobile, width: opened?.width ?? card?.closest<HTMLElement>("[data-reader-behind]")?.offsetWidth });
  }
  useLayoutEffect(() => {
    if (!covering) return;
    // Nothing behind may scroll, move the address or load another chapter meanwhile.
    const shell = readerShell.current, root = document.documentElement, before = root.style.overflow;
    shell?.setAttribute("data-studio-sheet-active", ""); root.style.overflow = "hidden";
    return () => { root.style.overflow = before; requestAnimationFrame(() => requestAnimationFrame(() => shell?.removeAttribute("data-studio-sheet-active"))); };
  }, [covering]);
  // However it closed, the verse, the scroll position and the focus return to where they were.
  useLayoutEffect(() => {
    const back = studyReturn.current;
    if (study || !back) return;
    studyReturn.current = null;
    if (mobile) { if (sheet.current) sheet.current.scrollTop = back.sheetY; }
    else {
      const card = document.getElementById(back.verse), panel = readerShell.current?.querySelector<HTMLElement>(":scope > [data-studio-panel]");
      if (panel) panel.scrollTop = back.panelY;
      window.scrollTo({ top: card && back.top !== undefined ? window.scrollY + card.getBoundingClientRect().top - back.top : back.y, behavior: "instant" });
    }
    if (back.focus instanceof HTMLElement && back.focus.isConnected) back.focus.focus({ preventScroll: true });
  }, [study, mobile]);
  const research = !intro && tab === "research";
  const notes = !intro && tab === "notes", beside = research || notes;
  const heading = intro ? "Articles" : research ? "Research" : notes ? "Notes" : "Commentary";
  const desktopPaneName = heading.toLowerCase();
  const titleContent = <><MessageSquare aria-hidden="true" className="size-4" /> {heading}</>;
  const panelTabs = <PanelTabs id={tabsId} tab={tab} notes={keepsNotes} draft={noteDraft} onChange={next=>{if(covering){setStripTab(next);return;}if(mobile)setOpened(null);setAsked(null);keepTab(next);}} />;
  const contents = <>{guestDrafts && importProject !== undefined && notebook && projectIdentity && !intro && !research && <GuestImport accountId={notebook} projectId={importProject} title={projectIdentity.title}/>}<div hidden={Boolean(intro)||beside} data-dx-kept-editors={beside?"":undefined} {...(intro||apart?{}:{id:`${tabsId}-commentary`,role:"tabpanel","aria-labelledby":`${tabsId}-commentary-tab`})}>{panel}</div>
    {!intro && <div data-writing-beside="" hidden={!research} id={`${tabsId}-research`} role="tabpanel" aria-labelledby={`${tabsId}-research-tab`}>{(research || covering && !panes && usual === "research") && <VerseResearchTab passage={selected} collection={researchScope} onStudy={openStudy} onLeave={mobile ? () => sheet.current?.close() : undefined}/>}</div>}
    {!intro && notebook && <div data-writing-beside="" hidden={!notes} id={`${tabsId}-notes`} role="tabpanel" aria-labelledby={`${tabsId}-notes-tab`}>{notes && <NotebookTab key={notebook} actor={notebook} passage={selected} importProject={guestDrafts?importProject:undefined} onLeave={mobile ? () => sheet.current?.close() : undefined}/>}</div>}
    {!intro && guest && <div data-writing-beside="" hidden={!notes} id={`${tabsId}-notes`} role="tabpanel" aria-labelledby={`${tabsId}-notes-tab`}>{notes && <GuestWriting kind="note" passage={selected}/>}</div>}
    {intro && activeIntro && <IntroPanel tabs={activeIntro.tabs} current={intro.tab} onSelect={tab=>setIntro({chapter:intro.chapter,tab})} onNavigate={mobile ? () => sheet.current?.close() : undefined} canEdit={activeIntro.canEdit} move={activeIntro.move} place={activeIntro.place} remove={activeIntro.remove}/>}
  </>;
  const showTabs=!intro&&!apart;
  const chooseInView=()=>[...readerShell.current?.querySelectorAll<HTMLElement>("[data-studio-verse-card]")??[]].find(card=>card.getBoundingClientRect().bottom>200)?.querySelector<HTMLButtonElement>(".verse-commentary-trigger")?.click();
  /** Two panes or three (AUS-304). The verse being read stays where it is. */
  function changeView(next:boolean,kind?:MiddleKind){
    holdVerse(readerShell.current,()=>{
      // What was open beside the text goes on in the middle pane, and comes back to its tab.
      if(next&&!apart&&!kind&&(tab==="research"||tab==="notes"))setKind(tab);
      if(kind){setKind(kind);setAskedStudy(null);}
      studyReturn.current=null;setOpened(null);setAsked(null);setThree(next);
    });
    // Panes follow a verse. Without one yet, the first verse in view is chosen.
    if(next&&!selected&&!viewSelected.current){
      viewSelected.current=true;
      chooseInView();
    }
  }
  const view:ReaderView={room,three:apart,kind:middleKind,notes:keepsNotes,choose:changeView};
  /** Ctrl or Command + . opens and closes the panel; the focus goes along (AUS-235). */
  const togglePanel=useEffectEvent(()=>{
    const shell=readerShell.current;
    if(!shell?.getClientRects().length||covering)return;
    if(mobile){if(sheet.current?.open)void closeSheet();else if(selected)openPanel();else chooseInView();return;}
    if(!project&&!selected){chooseInView();return;}
    const inside=panelBox()?.contains(document.activeElement),next=!desktopOpen;
    holdVerse(shell,()=>setDesktopOpen(next));
    if(next)panelBox()?.querySelector<HTMLElement>("[role=tab][aria-selected=true],[data-expand-collapse]")?.focus({preventScroll:true});
    else if(inside)(shell.querySelector<HTMLElement>(".verse-commentary-trigger[aria-pressed=true]")??panelBox()?.querySelector<HTMLElement>("[data-expand-collapse]"))?.focus({preventScroll:true});
  });
  useEffect(()=>{
    const press=(event:KeyboardEvent)=>{if(event.key!=="."||!(event.ctrlKey||event.metaKey)||event.altKey||event.shiftKey||event.defaultPrevented)return;event.preventDefault();togglePanel();};
    document.addEventListener("keydown",press);
    return()=>document.removeEventListener("keydown",press);
  },[]);
  const viewTrigger=()=>readerShell.current?.querySelector<HTMLElement>("[data-view-menu]")?.focus({preventScroll:true});
  const middleShown=middleKind==="notes"&&!keepsNotes?"research":middleKind;
  async function closeSheet(){const dialog=sheet.current;if(dialog?.open&&await confirmWorkspaceNavigation(dialog)&&dialog.open)dialog.close();}
  function chapterActions(chapter: string) {
    const data = chapter === initialKey ? introductions : adjacent[chapter]?.introductionPanel;
    return { available: !!data?.tabs.length, history: data?.history };
  }

  return (
    <StudioProjectTitle.Provider value={projectIdentity?{selected:projectIdentity,projects:projectDirectory,resumeSlug,resumeHref}:undefined}><RegisterChapter.Provider value={registerChapter}><IntroNavigation.Provider value={{ open: openIntro, chapterActions }}><Selection.Provider value={{ selected, select: pair ? selectElsewhere : select }}><Linked.Provider value={linked}><ReaderViewContext.Provider value={pair ? null : view}><ReaderReceipts key={(project??"guest")+":"+(receiptAccount??"guest")}>
      <div ref={readerShell} data-reader-workspace data-studio-recall={arrived||covering?undefined:""} data-studio-middle={pair||covering?undefined:""} data-studio-focus={covering?"":undefined} data-opened-path={project && initialKey ? projectPassageHref(project, initialKey.split(":")[0], Number(initialKey.split(":")[1])) : undefined} data-studio-columns={project || selected ? desktopOpen ? "open" : "collapsed" : undefined} data-project-panel-open={project && desktopOpen ? "true" : undefined} className={`relative grid w-full min-w-0 grid-cols-1 items-start md:gap-3 lg:gap-5 ${covering ? "md:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_22rem]" : project || selected ? (desktopOpen ? "md:grid-cols-[minmax(0,1fr)_minmax(18rem,var(--studio-pane,38%))]" : "md:grid-cols-[minmax(0,1fr)_3.75rem]") : ""}`}>
        <section aria-label="Scripture reader" className={`relative min-w-0 ${covering?"overflow-x-clip":""}`}><div data-reader-behind="" inert={covering} style={covering?{width:opened?.width}:undefined} className={covering?"invisible":undefined}><FreshCommentary.Provider value={freshCommentary}>{reader}</FreshCommentary.Provider></div>{covering&&study&&selected&&<StudyView key={study.kind+study.id} study={study} passage={selected} collection={researchScope} dock={dock} onClose={()=>setOpened(null)}/>}</section>
        {!mobile && desktopOpen && !covering && (project || selected) && <PaneDivider key={apart?"split":"panel"} pane={apart?"split":"panel"} controls={`${title}-desktop-pane`} label="Resize panel" />}
        {!mobile && apart && (project || selected) && <PaneDivider key={desktopOpen?"middle":"alone"} pane={desktopOpen?"middle":"alone"} controls={`${title}-middle-pane`} label="Resize middle pane" />}
        {!mobile && panes && (project || selected) && <MiddlePane id={`${title}-middle-pane`} covered={covering} kind={middleShown} passage={selected} collection={researchScope} naming={naming} target={askedStudy && askedStudy.verse===selected?.id ? askedStudy.study : null}
          notes={notebook?<NotebookTab key={notebook} actor={notebook} passage={selected} importProject={guestDrafts?importProject:undefined}/>:guest?<GuestWriting kind="note" passage={selected}/>:undefined}
          onKind={kind=>{setAskedStudy(null);setKind(kind);}} onStudy={openStudy} onLarge={next=>openStudy(next,true)} onVerse={selectElsewhere} onLink={setLink} onClose={()=>{changeView(false);requestAnimationFrame(viewTrigger);}}/>}
        {!mobile && (project || selected) && (
          <aside data-studio-panel aria-label={`${heading} panel`} className={`studio-commentary-surface hidden min-w-0 self-start md:sticky md:top-[calc(var(--site-header-height,5rem)+1rem)] md:me-4 md:block md:max-h-[calc(100dvh-var(--site-header-height,5rem)-6.25rem-env(safe-area-inset-bottom))] xl:max-h-[calc(100dvh-var(--site-header-height,5rem)-2rem)] md:overflow-y-auto md:overscroll-contain ${desktopOpen ? "rounded-3xl bg-md-surface-container" : ""}`}>
            <div className={desktopOpen ? "grid gap-2 p-3 lg:p-4" : ""}>
              {covering&&<div ref={setDock} className="min-w-0"/>}
              <div data-writing-beside={intro?undefined:""} className={`flex items-center justify-between gap-2 ${desktopOpen ? "border-b border-border-subtle pb-2" : ""}`}>
                <div className="flex min-w-0 flex-1 items-center gap-1">{desktopOpen&&reviewReturn&&<GuardedWorkspaceLink href={reviewReturn} prefetch={false} aria-label="Return to review queue" title="Return to review queue" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><ChevronLeft className="size-5 rtl:rotate-180" aria-hidden="true"/></GuardedWorkspaceLink>}<h2 className={desktopOpen && !showTabs ? "flex min-h-11 items-center gap-2 text-sm font-semibold" : "sr-only"}>{titleContent}</h2>{desktopOpen && showTabs && panelTabs}</div>
                {!covering&&<ExpandCollapse name={desktopPaneName} side="end" placement="inline" controls={`${title}-desktop-pane`} expanded={desktopOpen} onToggle={()=>holdVerse(readerShell.current,()=>setDesktopOpen(!desktopOpen))}/>}
              </div>
              <div id={`${title}-desktop-pane`} hidden={!desktopOpen}>{contents}</div>
            </div>
          </aside>
        )}
        {/* Named here: the full-screen editor hides the heading, which would take the name with it. */}
        <dialog ref={sheet} aria-label={heading} onClose={event=>{if(event.target===event.currentTarget)onSheetClose();}} onCancel={event=>{if(event.target!==event.currentTarget)return;/* a menu inside the sheet closes only itself */event.preventDefault();if(study)setOpened(null);else void closeSheet();}}
          onClick={event=>{if(event.target===event.currentTarget)void closeSheet();}}
          className="studio-commentary-surface studio-commentary-sheet fixed inset-x-0 mx-auto my-0 max-h-none w-full max-w-160 overflow-y-auto overscroll-contain rounded-t-3xl bg-md-dialog p-0 text-fg-primary shadow-xl backdrop:bg-scrim/45 md:hidden" data-sheet-stop={stop} onFocus={event=>{if(event.target.matches("textarea,[contenteditable=true],input:not([type=checkbox],[type=radio])"))setWriting(true);}}>
          {mobile && <div className="grid min-h-full grid-cols-1 content-start gap-2">
            <div className="sticky top-0 z-10 grid grid-cols-1 bg-md-dialog px-3 py-2">{!whole&&<SheetHandle stop={stop} onStop={next=>{setWriting(false);keepStop(next);}} onClose={()=>void closeSheet()}/>}{/* At very large text sizes the project moves to its own line instead of widening the panel. */}<div className="relative flex flex-wrap items-center gap-2">
              <h2 id={title} data-studio-sheet-heading tabIndex={-1} autoFocus className={intro ? "order-2 min-w-0 flex-auto inline-flex items-center gap-2 font-semibold outline-none" : "sr-only"}>{titleContent}</h2>
              {!intro&&<div className="order-2 min-w-0 flex-auto">{panelTabs}</div>}
              {reviewReturn?<GuardedWorkspaceLink href={reviewReturn} prefetch={false} aria-label="Return to review queue" title="Return to review queue" onNavigate={()=>sheet.current?.close()} className={`order-1 ${pageBackControlClass}`}><PageBackChevron/></GuardedWorkspaceLink>:<button type="button" aria-label={study?"Back to research":"Back to reader"} title={study?"Back to research":"Back to reader"} onClick={()=>{if(study)setOpened(null);else void closeSheet();}} className={`order-1 ${pageBackControlClass}`}><PageBackChevron /></button>}
              {projectIdentity&&<div data-studio-project-context className="order-3 ms-auto shrink-0"><StudioProjectSwitcher compact/></div>}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2 px-3 pb-[max(1rem,env(safe-area-inset-bottom))]">{study&&selected&&<StudyView key={study.kind+study.id} study={study} passage={selected} collection={researchScope} sheet onClose={()=>setOpened(null)}/>}<div hidden={Boolean(study)} data-dx-kept-editors={study?"":undefined} className="grid grid-cols-1 gap-2">{contents}</div></div>
          </div>}
        </dialog>
      </div>
    </ReaderReceipts></ReaderViewContext.Provider></Linked.Provider></Selection.Provider></IntroNavigation.Provider></RegisterChapter.Provider></StudioProjectTitle.Provider>
  );
}

/** Keep one chapter-aware entry point; creation belongs inside the panel. */
export function ChapterArticleActions({ chapter, label }: { chapter: string; label: string }) {
  const { open, chapterActions } = useContext(IntroNavigation);
  const confirmWorkspaceNavigation = useWorkspaceNavigation();
  const { available, history } = chapterActions(chapter);
  if (!available) return null;
  const actionLabel = `View articles for ${label}`;
  return <span className="ms-auto inline-flex">
    {history && <GuardedWorkspaceLink href={history} prefetch={false} aria-label={`Version history for ${label}`} title="Version history" className={actionButtonClass("quiet",true)}><History aria-hidden="true" className="size-5"/></GuardedWorkspaceLink>}
    <button type="button" data-introduction-trigger={chapter} aria-label={actionLabel} title={actionLabel}
    className={actionButtonClass("quiet",true)} onClick={async event=>{
      const trigger=event.currentTarget;
      if(await confirmWorkspaceNavigation(document,trigger))open(chapter,"chapter");
    }}><semanticIcons.articles aria-hidden="true" className="size-5"/></button>
  </span>;
}

export function VerseCard({ passage, marked, children, displayLabel, permalink, resumeAnchor, coverage, commentaryCount=0, translated=false, readingMarksAction, attention }: { attention?:VerseAttention; coverage?:ReaderCoveragePrefs; commentaryCount?:number; translated?:boolean; resumeAnchor?: string; passage: ReaderSelection; displayLabel?: string; permalink?: string; marked: boolean; children: ReactNode; readingMarksAction?:ReactNode }) {
  const selection = useContext(Selection);
  const active = selection.selected?.id === passage.id, linked = useContext(Linked), belongs = !active && linked?.ids.has(passage.id);
  const fresh=useContext(FreshCommentary)[passage.id];
  const hasCommentary = (fresh?.count ?? commentaryCount) > 0;
  const confirmed=useConfirmedCommentaryReads();
  const status=readerAttentionState(coverage?(fresh?fresh.attention:attention):undefined,confirmed);
  const actionLabel=`Open commentary for ${passage.title} ${displayLabel ?? `${passage.chapter}:${passage.verse}`}`;
  const trigger = useRef<HTMLButtonElement>(null);
  return <article id={passage.id} data-studio-verse-card data-linked={belongs || undefined} aria-labelledby={`${passage.id}-commentary-trigger`}
    className={`relative scroll-mt-[calc(var(--site-header-height,7.5625rem)+4.5rem)] md:scroll-mt-[calc(var(--site-header-height,4.3125rem)+4.5rem)] cursor-pointer py-4 ${active || (marked && !selection.selected) ? "bg-highlight-selection" : belongs ? "bg-md-surface-container" : ""}`}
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
        aria-label={[actionLabel,status.label,belongs?`belongs to ${linked!.name}`:""].filter(Boolean).join(", ")} title={status.label||undefined}
        className="verse-commentary-trigger absolute start-0 top-0 inline-flex min-h-11 w-12 items-start justify-start gap-1 rounded-xl pt-1 ps-1 text-start font-mono text-[11px] leading-[1.2] text-fg-secondary"
        onClick={() => selection.select(passage)}>
        <span className="min-w-0 wrap-anywhere">{displayLabel ?? passage.verse}</span>{belongs && <span aria-hidden="true" title={linked!.name} className="mt-0.5 size-1.5 shrink-0 rounded-full bg-md-primary"/>}
        {status.marker&&<span aria-hidden="true" data-verse-attention={status.marker} className="dx-verse-attention">{status.marker==="review"?"!":null}</span>}
      </button>
      {readingMarksAction??(permalink && <Link href={permalink} prefetch={false}
        aria-label={`Permalink for ${passage.title} ${passage.chapter}:${passage.verse}`} title="Open verse permalink"
        className="absolute end-0 top-0 inline-flex size-11 items-center justify-center rounded-full text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">
        <Link2 aria-hidden="true" className="size-4"/>
      </Link>)}
      <div className={`min-w-0 ps-14 ${permalink||readingMarksAction ? "pe-12" : "pe-3"}`}>{children}</div>
    </div>
  </article>;
}
