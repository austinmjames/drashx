"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft, BookOpen, FileDown, Files, FolderOpen, Library, Lock,
  Menu, NotebookPen, PanelLeft, Search, Settings, SquarePen, UserRound, X, type LucideIcon,
} from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { confirmWorkspaceNavigation } from "@/app/components/guarded-workspace-link";
import { projectNavigationGroups, type ProjectDestinationId } from "@/lib/project-navigation";

type RailTooltip = { label: string; top: number; left?: number; right?: number };

const tile = "relative inline-flex min-h-14 w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-normal leading-tight text-fg-secondary focus-visible:outline-2 focus-visible:outline-focus-ring";
const active = " hover:bg-md-surface-high aria-[current=page]:bg-md-secondary-container";
const icons: Record<ProjectDestinationId,LucideIcon> = {
  reader:SquarePen, articles:Files, research:Search, texts:BookOpen, resources:Library,
  notebook:NotebookPen, overview:FolderOpen, export:FileDown,
};

const memoryStorage=new Map<string,string>();
function readStorage(key: string) {try {return localStorage.getItem(key) ?? memoryStorage.get(key) ?? "";} catch {return memoryStorage.get(key) ?? "";}}
function writeStorage(key:string,value:string) {memoryStorage.set(key,value);try {localStorage.setItem(key,value);}catch { /* client preference only */ }window.dispatchEvent(new Event("dx-workspace-rail"));}
function subscribeStorage(listener:()=>void){window.addEventListener("dx-workspace-rail",listener);window.addEventListener("storage",listener);return()=>{window.removeEventListener("dx-workspace-rail",listener);window.removeEventListener("storage",listener);};}
const emptyStorage=()=>"";
const subscribeHydration=()=>()=>{};
const clientHydrated=()=>true;
const serverHydrated=()=>false;
export function ProjectNavigation({ projects, resumeSlug, resumeHref, storageKey, ownerPublicHref, initialPath }: {
  projects: readonly {slug:string}[]; resumeSlug:string|null; resumeHref:string|null; storageKey:string; ownerPublicHref:string|null; initialPath:string;
}) {
  const routerPath=usePathname();
  const hydrated=useSyncExternalStore(subscribeHydration,clientHydrated,serverHydrated);
  const pathname=hydrated?(routerPath??initialPath):initialPath;
  const query = useSearchParams();
  const router = useRouter();
  const storedProject=useSyncExternalStore(subscribeStorage,()=>readStorage(storageKey+":project"),emptyStorage);
  const storedCompact=useSyncExternalStore(subscribeStorage,()=>readStorage(storageKey+":compact"),emptyStorage);
  const routeProject=projects.find(project=>pathname===`/projects/${encodeURIComponent(project.slug)}`||pathname.startsWith(`/projects/${encodeURIComponent(project.slug)}/`));
  const selected=routeProject??projects.find(project=>project.slug===storedProject)??projects.find(project=>project.slug===resumeSlug)??projects[0];
  const slug=selected?.slug??null;
  useEffect(()=>{if(routeProject)writeStorage(storageKey+":project",routeProject.slug);},[routeProject,storageKey]);
  // Keep former People/Settings bookmarks working now that their panels
  // are route-backed tabs. Unknown fragments and explicit tabs are untouched.
  useEffect(()=>{
    if(!slug||pathname!=="/projects/"+encodeURIComponent(slug)||query.has("tab"))return;
    const hash=window.location.hash;
    const tab=hash==="#project-people"||hash==="#project-invites"?"people":
      hash==="#project-settings"||hash==="#project-translation"?"settings":null;
    if(!tab)return;
    const next=new URLSearchParams(query.toString());next.set("tab",tab);
    router.replace(pathname+"?"+next+hash);
  },[pathname,query,router,slug]);
  const menusId = useId();
  const menu = useRef<HTMLDetailsElement>(null);
  const compact = useRef<HTMLElement>(null);
  const desktop = useRef<HTMLButtonElement>(null);
  const compactResearchButton = useRef<HTMLButtonElement>(null);
  const wideResearchButton = useRef<HTMLButtonElement>(null);
  const compactBack = useRef<HTMLButtonElement>(null);
  const wideBack = useRef<HTMLButtonElement>(null);
  const [research,setResearch] = useState<"compact"|"wide"|null>(null);
  const wideCompact=storedCompact==="1";
  const setWideCompact=(value:boolean)=>writeStorage(storageKey+":compact",value?"1":"0");
  const [tooltip, setTooltip] = useState<RailTooltip | null>(null);
  useEffect(() => {
    const hide = () => setTooltip(null);
    window.addEventListener("resize", hide);
    window.addEventListener("scroll", hide, true);
    return () => {
      window.removeEventListener("resize", hide);
      window.removeEventListener("scroll", hide, true);
    };
  }, []);
  const [primary,secondary] = projectNavigationGroups({slug,pathname,articlesOpen:query.has("intro"),verse:query.get("v"),canPublish:!!slug,resumeHref:slug===resumeSlug?resumeHref:null});

  function back(which:"compact"|"wide",restore = true) {
    setTooltip(null);
    setResearch(null);
    if (restore) requestAnimationFrame(()=>(which==="compact"?compactResearchButton:wideResearchButton).current?.focus());
  }
  function escape(event:KeyboardEvent<HTMLDetailsElement>,which:"compact"|"wide") {
    if (event.key!=="Escape" || !event.currentTarget.open) return;
    event.stopPropagation();
    if (research===which) back(which);
    else { event.currentTarget.open=false; (which==="compact"?compact:desktop).current?.focus(); }
  }
  function renderLinks(which:"compact"|"wide") {
    const isResearch = research===which;
    const iconsOnly = which==="wide" && wideCompact;
    const text = iconsOnly ? "sr-only" : "dx-nav-label";
    function tooltipEvents(label: string) {
      if (!iconsOnly) return {};
      const show = ({currentTarget}: {currentTarget: HTMLElement}) => {
        const rect = currentTarget.getBoundingClientRect();
        const rail = currentTarget.closest("[data-project-rail]")?.getBoundingClientRect() ?? rect;
        const rtl = getComputedStyle(currentTarget).direction === "rtl";
        setTooltip({ label, top: rect.top + rect.height / 2,
          ...(rtl ? {right: window.innerWidth - rail.left + 8} : {left: rail.right + 8}) });
      };
      const hide = () => setTooltip(null);
      return { onMouseEnter: show, onMouseLeave: hide, onFocus: show, onBlur: hide };
    }
    const group = isResearch?secondary:primary;
    return <nav aria-label={isResearch?"Research navigation":"Workspace navigation"} id={`${menusId}-${which}`}
      className={`dx-scroll max-h-[60dvh] min-w-0 overflow-y-auto overscroll-contain p-1.5 ${which === "compact" ? "rounded-2xl border border-border-subtle bg-md-surface-container shadow-lg" : "border-t border-border-subtle xl:flex xl:min-h-0 xl:flex-1 xl:flex-col xl:max-h-none xl:overflow-hidden"}`}>
      <ul className={`grid min-w-0 gap-1 grid-cols-4 xl:grid-cols-1 xl:content-start xl:overflow-y-auto xl:min-h-0 xl:flex-1`}>
        {isResearch && <li className="min-w-0" {...tooltipEvents("Back to workspace navigation")}>
          <button type="button" ref={which==="compact"?compactBack:wideBack} aria-label="Back to workspace navigation"
            className={tile+active} onClick={()=>back(which)}>
            <ArrowLeft className="size-5 shrink-0" aria-hidden="true"/><span className={text}>Back</span>
          </button>
        </li>}
        {group.destinations.map(destination=>{
          const Icon=icons[destination.id];
          const content=<><Icon className="size-5 shrink-0" aria-hidden="true"/><span className={text}>{destination.label}</span></>;
          return <li key={destination.id} className="min-w-0" {...tooltipEvents(!destination.href && !destination.group ? `${destination.label} unavailable` : destination.label)}>
            {destination.href ? <Link href={destination.href} prefetch={false}
              aria-current={destination.current?"page":undefined} className={tile+active}
              onNavigate={event=>{
                if(!confirmWorkspaceNavigation()){event.preventDefault();return;}
                back(which,false);
                if(which==="compact"&&menu.current)menu.current.open=false;
              }}>{content}</Link>
              : destination.group ? <button type="button" className={tile+active} aria-current={destination.current?"page":undefined} aria-expanded={false}
                ref={which==="compact"?compactResearchButton:wideResearchButton} aria-controls={`${menusId}-${which}`}
                onClick={()=>{
                  setTooltip(null);
                  setResearch(which);
                  requestAnimationFrame(()=>(which==="compact"?compactBack:wideBack).current?.focus());
                }}>{content}</button>
                : <button type="button" disabled={!iconsOnly} aria-disabled="true" aria-label={`${destination.label} unavailable`} title={iconsOnly ? undefined : `${destination.label} unavailable`}
                  className={tile+" cursor-not-allowed text-fg-secondary opacity-65"}>
                  {content}<Lock className="absolute end-1 top-1 size-3" aria-hidden="true"/>
                </button>}
          </li>;
        })}
        {!isResearch && <li className="min-w-0" {...tooltipEvents("Profile")}>
          <Link href="/profile/view" prefetch={false} aria-current={pathname.startsWith("/profile")||pathname===ownerPublicHref?"page":undefined} className={tile+active} onNavigate={event=>{
            if(!confirmWorkspaceNavigation()){event.preventDefault();return;}
            back(which,false); if(which==="compact"&&menu.current)menu.current.open=false;
          }}><UserRound className="size-5" aria-hidden="true"/><span className={text}>Profile</span></Link>
        </li>}
        {!isResearch && which==="compact" && <li className="min-w-0"><Link href="/settings" prefetch={false} aria-current={pathname.startsWith("/settings")?"page":undefined} className={tile+active} onNavigate={event=>{if(!confirmWorkspaceNavigation()){event.preventDefault();return;}back(which,false);if(menu.current)menu.current.open=false;}}><Settings className="size-5" aria-hidden="true"/><span className={text}>Settings</span></Link></li>}
      </ul>
      {which==="wide" && <div className="mt-auto shrink-0 border-t border-border-subtle pt-1" {...tooltipEvents("Settings")}><Link href="/settings" prefetch={false} aria-current={pathname.startsWith("/settings")?"page":undefined} className={tile+active} onNavigate={event=>{if(!confirmWorkspaceNavigation()){event.preventDefault();return;}back(which,false);}}><Settings className="size-5" aria-hidden="true"/><span className={text}>Settings</span></Link></div>}
    </nav>;
  }
  if(pathname==="/")return null;
  return <>
    <details ref={menu} data-global-navigation data-global-nav-mobile data-project-navigation="compact"
      className="group fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-20 pointer-events-none flex flex-col items-start xl:hidden"
      onKeyDown={event=>escape(event,"compact")}
      onToggle={event=>{if(!event.currentTarget.open&&research==="compact")back("compact",false);}}>
      <summary ref={compact} aria-label="Workspace navigation" title="Workspace navigation"
        className="pointer-events-auto flex size-11 cursor-pointer list-none items-center justify-center rounded-full border border-border-subtle bg-md-surface-container text-fg-primary shadow-md focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">
        <Menu aria-hidden="true" className="size-5 group-open:hidden"/>
        <X aria-hidden="true" className="hidden size-5 group-open:block"/>
      </summary>
      <div className="pointer-events-auto absolute inset-x-0 bottom-full mb-2 max-w-sm">
        {renderLinks("compact")}
      </div>
    </details>
    {/* Reserve the rail width in the document, but keep controls fixed to the viewport. */}
    <div data-global-navigation data-project-rail className={`hidden shrink-0 self-stretch xl:block ${wideCompact ? "w-14" : "w-[5.25rem]"}`}>
      <div data-project-navigation="wide" data-collapsed={wideCompact}
        className={`fixed bottom-0 start-0 top-[var(--site-header-height,5rem)] z-20 flex flex-col border-e border-border-subtle bg-md-surface-container ${wideCompact ? "w-14" : "w-[5.25rem]"}`}
        onKeyDown={event=>{
          if (event.key!=="Escape") return;
          event.stopPropagation();
          if (research==="wide") back("wide");
          else {
            setTooltip(null);
            setWideCompact(true);
            desktop.current?.focus();
          }
        }}>
        <button ref={desktop} type="button" aria-label="Compact workspace sidebar" aria-pressed={wideCompact}
          title={wideCompact?"Expand workspace sidebar":"Collapse workspace sidebar"}
          className="flex min-h-11 w-full shrink-0 items-center justify-center px-2 focus-visible:outline-2 focus-visible:outline-focus-ring"
          onClick={()=>{setTooltip(null);setWideCompact(!wideCompact);}}>
          <PanelLeft aria-hidden="true" className="size-5 shrink-0"/>
        </button>
        {renderLinks("wide")}
        {wideCompact && tooltip && createPortal(
          <span data-project-rail-tooltip aria-hidden="true" className="pointer-events-none fixed z-50 max-w-52 -translate-y-1/2 whitespace-normal rounded-lg bg-inverted px-2 py-1 text-xs font-medium text-fg-inverted shadow-lg"
            style={{top:tooltip.top,left:tooltip.left,right:tooltip.right}}>{tooltip.label}</span>,
          document.body,
        )}
      </div>
    </div>
  </>;
}
