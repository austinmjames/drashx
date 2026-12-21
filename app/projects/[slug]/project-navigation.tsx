"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ProjectContextControl, useWorkspaceProject, readWorkspaceStorage, writeWorkspaceStorage, subscribeWorkspaceStorage,emptyWorkspaceStorage } from "@/app/components/workspace-project-context";
import type { ReaderProject } from "@/lib/project-passage";
import {
  ArrowLeft, BookOpen, FileDown, Files, FolderOpen, Library, Lock, MessageSquareCheck,
  NotebookPen, PanelLeft, Search, Settings, SquarePen, UserRound, type LucideIcon,
} from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { MobileWorkspaceNavigation } from "@/app/components/mobile-workspace-navigation";
import { confirmWorkspaceNavigation } from "@/app/components/guarded-workspace-link";
import { projectNavigationGroups, type ProjectDestinationId } from "@/lib/project-navigation";

type RailTooltip = { label: string; top: number; left?: number; right?: number };

const tile = "relative inline-flex min-h-14 w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-normal leading-tight text-fg-secondary focus-visible:outline-2 focus-visible:outline-focus-ring";
const active = " hover:bg-md-surface-high aria-[current=page]:bg-md-secondary-container";
const icons: Record<ProjectDestinationId,LucideIcon> = {
  reader:SquarePen, articles:Files, research:Search, review:MessageSquareCheck, texts:BookOpen, resources:Library,
  notebook:NotebookPen, overview:FolderOpen, export:FileDown,
};

export function ProjectNavigation({ projects, resumeSlug, resumeHref, storageKey, ownerPublicHref, initialPath, reviewAttention, reviewCounts }: {
  projects: readonly ReaderProject[]; resumeSlug:string|null; resumeHref:string|null; storageKey:string; ownerPublicHref:string|null; initialPath:string; reviewAttention:number|null; reviewCounts:Record<string,number>;
}) {
  const {pathname,selected}=useWorkspaceProject({projects,resumeSlug,resumeHref,storageKey,initialPath});
  const query=useSearchParams(),router=useRouter();
  const storedCompact=useSyncExternalStore(subscribeWorkspaceStorage,()=>readWorkspaceStorage(storageKey+":compact"),emptyWorkspaceStorage);
  const slug=selected?.slug??null;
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
  const desktop = useRef<HTMLButtonElement>(null);
  const wideResearchButton = useRef<HTMLButtonElement>(null);
  const wideBack = useRef<HTMLButtonElement>(null);
  const [research,setResearch] = useState(false);
  const wideCompact=storedCompact==="1";
  const setWideCompact=(value:boolean)=>writeWorkspaceStorage(storageKey+":compact",value?"1":"0");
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
  const [primary,secondary] = projectNavigationGroups({slug,pathname,articlesOpen:query.has("intro"),verse:query.get("v"),canPublish:!!slug,resumeHref:slug===resumeSlug?resumeHref:null,reviewAttention,reviewProject:slug});

  function back(restore = true) {
    setTooltip(null);
    setResearch(false);
    if (restore) requestAnimationFrame(()=>wideResearchButton.current?.focus());
  }
  function renderDesktopLinks() {
    const isResearch = research;
    const iconsOnly = wideCompact;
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
    return <nav aria-label={isResearch?"Research navigation":"Workspace navigation"} id={`${menusId}-wide`}
      className="dx-scroll max-h-[60dvh] min-w-0 overflow-y-auto overscroll-contain p-1.5 border-t border-border-subtle xl:flex xl:min-h-0 xl:flex-1 xl:flex-col xl:max-h-none xl:overflow-hidden">
      <ul className={`grid min-w-0 gap-1 grid-cols-4 xl:grid-cols-1 xl:content-start xl:overflow-y-auto xl:min-h-0 xl:flex-1`}>
        {isResearch && <li className="min-w-0" {...tooltipEvents("Back to workspace navigation")}>
          <button type="button" ref={wideBack} aria-label="Back to workspace navigation"
            className={tile+active} onClick={()=>back()}>
            <ArrowLeft className="size-5 shrink-0" aria-hidden="true"/><span className={text}>Back</span>
          </button>
        </li>}
        {group.destinations.filter(destination=>destination.id!=="overview").map(destination=>{
          const Icon=icons[destination.id];
          const content=<><Icon className="size-5 shrink-0" aria-hidden="true"/><span className={text}>{destination.label}</span>{!!destination.badge&&<span aria-hidden="true" className="absolute top-1 end-1 rounded-full bg-md-primary px-1 text-[10px] text-md-on-primary">{destination.badge>99?"99+":destination.badge}</span>}</>;
          return <li key={destination.id} className="min-w-0" {...tooltipEvents(!destination.href && !destination.group ? `${destination.label} unavailable` : destination.label)}>
            {destination.href ? <Link href={destination.href} prefetch={false}
              aria-current={destination.current?"page":undefined} aria-label={destination.badge?`${destination.label}, ${destination.badge} items need review`:undefined} className={tile+active}
              onNavigate={event=>{
                if(!confirmWorkspaceNavigation()){event.preventDefault();return;}
                back(false);
              }}>{content}</Link>
              : destination.group ? <button type="button" className={tile+active} aria-current={destination.current?"page":undefined} aria-expanded={false}
                ref={wideResearchButton} aria-controls={`${menusId}-wide`}
                onClick={()=>{
                  setTooltip(null);
                  setResearch(true);
                  requestAnimationFrame(()=>wideBack.current?.focus());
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
            back(false);
          }}><UserRound className="size-5" aria-hidden="true"/><span className={text}>Profile</span></Link>
        </li>}

      </ul>
      <div className="mt-auto shrink-0 border-t border-border-subtle pt-1" {...tooltipEvents("Settings")}><Link href="/settings" prefetch={false} aria-current={pathname.startsWith("/settings")?"page":undefined} className={tile+active} onNavigate={event=>{if(!confirmWorkspaceNavigation()){event.preventDefault();return;}back(false);}}><Settings className="size-5" aria-hidden="true"/><span className={text}>Settings</span></Link></div>
    </nav>;
  }

  return <>
    <MobileWorkspaceNavigation primary={primary} secondary={secondary} pathname={pathname} profileCurrent={pathname.startsWith("/profile")||pathname===ownerPublicHref} settingsCurrent={pathname.startsWith("/settings")}/>
    {/* Reserve the rail width in the document, but keep controls fixed to the viewport. */}
    {pathname!=="/"&&<div data-global-navigation data-project-rail className={`hidden shrink-0 self-stretch xl:block ${wideCompact ? "w-14" : "w-[5.25rem]"}`}>
      <div data-project-navigation="wide" data-collapsed={wideCompact}
        className={`fixed bottom-0 start-0 top-[var(--site-header-height,5rem)] z-20 flex flex-col border-e border-border-subtle bg-md-surface-container ${wideCompact ? "w-14" : "w-[5.25rem]"}`}
        onKeyDown={event=>{
          if (event.key!=="Escape"||event.defaultPrevented||(event.target instanceof HTMLElement&&event.target.closest("dialog[open]"))) return;
          event.stopPropagation();
          if (research) back();
          else {
            setTooltip(null);
            setWideCompact(true);
            desktop.current?.focus();
          }
        }}>
        <ProjectContextControl projects={projects} selected={selected} pathname={pathname} resumeSlug={resumeSlug} resumeHref={resumeHref} variant="rail" compact={wideCompact} reviewCounts={reviewCounts}/>
        <button ref={desktop} type="button" aria-label="Compact workspace sidebar" aria-pressed={wideCompact}
          title={wideCompact?"Expand workspace sidebar":"Collapse workspace sidebar"}
          className="flex min-h-11 w-full shrink-0 items-center justify-center px-2 focus-visible:outline-2 focus-visible:outline-focus-ring"
          onClick={()=>{setTooltip(null);setWideCompact(!wideCompact);}}>
          <PanelLeft aria-hidden="true" className="size-5 shrink-0"/>
        </button>
        {renderDesktopLinks()}
        {wideCompact && tooltip && createPortal(
          <span data-project-rail-tooltip aria-hidden="true" className="pointer-events-none fixed z-50 max-w-52 -translate-y-1/2 whitespace-normal rounded-lg bg-inverted px-2 py-1 text-xs font-medium text-fg-inverted shadow-lg"
            style={{top:tooltip.top,left:tooltip.left,right:tooltip.right}}>{tooltip.label}</span>,
          document.body,
        )}
      </div>
    </div>}
  </>;
}
