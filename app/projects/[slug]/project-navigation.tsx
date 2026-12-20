"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft, BookOpen, ChevronDown, FileDown, Files, FolderOpen, Library, Lock,
  NotebookPen, PanelLeft, PanelTop, Search, SquarePen, type LucideIcon,
} from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { confirmWorkspaceNavigation } from "@/app/components/guarded-workspace-link";
import { projectNavigationGroups, type ProjectDestinationId } from "@/lib/project-navigation";

const tile = "relative inline-flex min-h-14 w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-medium leading-tight text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring";
const active = " hover:bg-md-surface-high aria-[current=page]:bg-md-secondary-container";
const icons: Record<ProjectDestinationId,LucideIcon> = {
  reader:SquarePen, articles:Files, research:Search, library:BookOpen, resources:Library,
  notebook:NotebookPen, overview:FolderOpen, export:FileDown,
};

export function ProjectNavigation({ slug, title, mayWrite, mayManage, canPublish, children }: {
  slug:string; title:string; mayWrite:boolean; mayManage:boolean; canPublish:boolean; children:ReactNode;
}) {
  const pathname = usePathname();
  const query = useSearchParams();
  const router = useRouter();
  // Keep former People/Settings bookmarks working now that their panels
  // are route-backed tabs. Unknown fragments and explicit tabs are untouched.
  useEffect(()=>{
    if(pathname!=="/projects/"+encodeURIComponent(slug)||query.has("tab"))return;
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
  const desktop = useRef<HTMLElement>(null);
  const compactResearchButton = useRef<HTMLButtonElement>(null);
  const wideResearchButton = useRef<HTMLButtonElement>(null);
  const compactBack = useRef<HTMLButtonElement>(null);
  const wideBack = useRef<HTMLButtonElement>(null);
  const [research,setResearch] = useState<"compact"|"wide"|null>(null);
  const [primary,secondary] = projectNavigationGroups({slug,pathname,articlesOpen:query.has("intro"),verse:query.get("v"),mayWrite,mayManage,canPublish});

  function back(which:"compact"|"wide",restore = true) {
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
    const group = isResearch?secondary:primary;
    return <nav aria-label={isResearch?"Project research":"In this project"} id={`${menusId}-${which}`}
      className="dx-scroll max-h-[65dvh] min-w-0 overflow-y-auto overscroll-contain border-t border-border-subtle p-1.5 xl:max-h-[calc(100dvh-var(--site-header-height,5rem)-3rem)]">
      <ul className={`grid min-w-0 gap-1 ${isResearch?"grid-cols-4":"grid-cols-5"} xl:grid-cols-1`}>
        {isResearch && <li className="min-w-0">
          <button type="button" ref={which==="compact"?compactBack:wideBack} aria-label="Back to project navigation"
            className={tile+active} onClick={()=>back(which)}>
            <ArrowLeft className="size-5 shrink-0" aria-hidden="true"/><span>Back</span>
          </button>
        </li>}
        {group.destinations.map(destination=>{
          const Icon=icons[destination.id];
          const content=<><Icon className="size-5 shrink-0" aria-hidden="true"/><span>{destination.label}</span></>;
          return <li key={destination.id} className="min-w-0">
            {destination.href ? <Link href={destination.href} prefetch={false}
              aria-current={destination.current?"page":undefined} className={tile+active}
              onNavigate={event=>{
                if(!confirmWorkspaceNavigation()){event.preventDefault();return;}
                back(which,false);
                if(which==="compact"&&menu.current)menu.current.open=false;
              }}>{content}</Link>
              : destination.group ? <button type="button" className={tile+active} aria-expanded={false}
                ref={which==="compact"?compactResearchButton:wideResearchButton} aria-controls={`${menusId}-${which}`}
                onClick={()=>{
                  setResearch(which);
                  requestAnimationFrame(()=>(which==="compact"?compactBack:wideBack).current?.focus());
                }}>{content}</button>
                : <button type="button" disabled aria-label={`${destination.label} unavailable`} title={`${destination.label} unavailable`}
                  className={tile+" cursor-not-allowed text-fg-secondary opacity-65"}>
                  {content}<Lock className="absolute end-1 top-1 size-3" aria-hidden="true"/>
                </button>}
          </li>;
        })}
      </ul>
    </nav>;
  }
  return <div className="dx-project-layout w-full min-w-0 flex-1 xl:flex">
    <details ref={menu} data-project-navigation="compact"
      className="group shrink-0 border-b border-border-subtle bg-md-surface-container xl:hidden"
      onKeyDown={event=>escape(event,"compact")}
      onToggle={event=>{if(!event.currentTarget.open&&research==="compact")back("compact",false);}}>
      <summary ref={compact} aria-label="Project navigation" title="Project navigation"
        className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">
        <PanelTop aria-hidden="true" className="size-5 shrink-0"/>
        <span dir="auto" className="min-w-0 flex-1 truncate">{title}</span>
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open:rotate-180"/>
      </summary>
      {renderLinks("compact")}
    </details>
    <details open data-project-navigation="wide"
      className="group hidden shrink-0 border-e border-border-subtle bg-md-surface-container xl:sticky xl:top-[var(--site-header-height,5rem)] xl:block xl:self-start xl:open:w-[5.25rem]"
      onKeyDown={event=>escape(event,"wide")}
      onToggle={event=>{if(!event.currentTarget.open&&research==="wide")back("wide",false);}}>
      <summary ref={desktop} aria-label="Project sidebar" title={title}
        className="flex min-h-11 cursor-pointer list-none items-center justify-center px-2 focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">
        <PanelLeft aria-hidden="true" className="size-5 shrink-0"/>
      </summary>
      {renderLinks("wide")}
    </details>
    <div className="flex min-w-0 flex-1 flex-col">{children}</div>
  </div>;
}
