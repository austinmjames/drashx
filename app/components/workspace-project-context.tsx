"use client";

import { Check, ChevronDown, Ellipsis, FolderPlus, LayoutList, X } from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { PROJECT_READER_SELECTION, projectCreationHref, projectPassageHref, type ReaderProject } from "@/lib/project-passage";
import { parseVerseQuery } from "@/lib/reader-types";
import { ProjectBadge } from "./project-badge";
import { GuardedWorkspaceLink } from "./guarded-workspace-link";

const memoryStorage=new Map<string,string>();
export function readWorkspaceStorage(key:string){try{return localStorage.getItem(key)??memoryStorage.get(key)??"";}catch{return memoryStorage.get(key)??"";}}
export function writeWorkspaceStorage(key:string,value:string){if(readWorkspaceStorage(key)===value)return;memoryStorage.set(key,value);try{localStorage.setItem(key,value);}catch{/* optional */}window.dispatchEvent(new Event("dx-workspace-rail"));}
export function subscribeWorkspaceStorage(listener:()=>void){window.addEventListener("dx-workspace-rail",listener);window.addEventListener("storage",listener);return()=>{window.removeEventListener("dx-workspace-rail",listener);window.removeEventListener("storage",listener);};}
export const emptyWorkspaceStorage=()=>"";
const subscribeHydration=()=>()=>{};
const hydrated=()=>true,serverHydrated=()=>false;

type ContextProps={projects:readonly ReaderProject[];resumeSlug:string|null;resumeHref:string|null;storageKey:string;initialPath:string};
export function useWorkspaceProject({projects,resumeSlug,storageKey,initialPath}:ContextProps){
 const live=usePathname(),ready=useSyncExternalStore(subscribeHydration,hydrated,serverHydrated);
 const pathname=ready?(live??initialPath):initialPath;
 const search=useSearchParams();
 const stored=useSyncExternalStore(subscribeWorkspaceStorage,()=>readWorkspaceStorage(storageKey+":project"),emptyWorkspaceStorage);
 const routeProject=projects.find(p=>pathname===`/projects/${encodeURIComponent(p.slug)}`||pathname.startsWith(`/projects/${encodeURIComponent(p.slug)}/`));
 const reviewProject=pathname==="/review"?projects.find(p=>p.slug===(search.get("project")??"")):undefined;
 const selected=routeProject??reviewProject??projects.find(p=>p.slug===stored)??projects.find(p=>p.slug===resumeSlug)??projects[0];
 useEffect(()=>{if(routeProject)writeWorkspaceStorage(storageKey+":project",routeProject.slug);else if(reviewProject)writeWorkspaceStorage(storageKey+":project",reviewProject.slug);},[routeProject,reviewProject,storageKey]);
 return {pathname,selected};
}
type Passage={book:string;chapter:number;verse?:number};
type Selection=Passage&{pathname:string;requested:string|null};
const choice="flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-3 py-2 text-sm text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring";
const iconClass="size-5 shrink-0";
export function ProjectContextControl({projects,selected,pathname,resumeSlug,resumeHref,variant,compact=false,reviewCounts={}}:{
 projects:readonly ReaderProject[];selected?:ReaderProject;pathname:string;resumeSlug:string|null;resumeHref:string|null;variant:"mobile"|"rail"|"pane";compact?:boolean;reviewCounts?:Record<string,number>;
}){
 const query=useSearchParams(),[open,setOpen]=useState(false),[visiblePassage,setVisiblePassage]=useState<Selection|null>(null);
 const id=useId(),dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null),heading=useRef<HTMLHeadingElement>(null);
 const route=/^(?:\/read|\/projects\/[^/]+\/commentary)\/([^/]+)\/(\d+)$/.exec(pathname);
 const current=visiblePassage?.pathname===pathname&&visiblePassage.requested===query.get("v")?visiblePassage:route?{book:route[1],chapter:Number(route[2]),verse:parseVerseQuery(query.get("v")??undefined)?.start}:undefined;
 const label=selected?`Project menu, current: ${selected.title}`:"Create project";
 useEffect(()=>{function choose(e:Event){setVisiblePassage((e as CustomEvent<Selection>).detail);}window.addEventListener(PROJECT_READER_SELECTION,choose);return()=>window.removeEventListener(PROJECT_READER_SELECTION,choose);},[]);
 useEffect(()=>{dialog.current?.close();},[pathname]);
 useEffect(()=>{if(!open)return;const el=dialog.current;if(el&&!el.open){el.showModal();if(variant==="rail"){const b=trigger.current?.getBoundingClientRect();if(b){el.style.top=`${Math.min(b.top,innerHeight/2)}px`;if(getComputedStyle(trigger.current!).direction==="rtl")el.style.right=`${innerWidth-b.left+8}px`;else el.style.left=`${b.right+8}px`;}}heading.current?.focus({preventScroll:true});}},[open,variant]);
 useEffect(()=>{const mq=matchMedia("(min-width:1280px)");const change=()=>{if((variant==="rail")!==mq.matches)dialog.current?.close();};mq.addEventListener("change",change);return()=>mq.removeEventListener("change",change);},[variant]);
 function close(restore=true){dialog.current?.close();setOpen(false);if(restore)requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));}
 const root=variant==="mobile"?"xl:hidden border-t border-border-subtle px-2 pb-1":variant==="pane"?"min-w-0 md:hidden":"px-1.5 py-1 border-b border-border-subtle";
 const base="flex min-h-11 w-full min-w-0 items-center gap-2 rounded-xl text-sm text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring";
 const style=variant==="rail"?base+" flex-col justify-center gap-0.5 px-1 py-1.5 text-[11px] leading-tight":base+" px-2 text-start"+(variant==="pane"?" text-xs":"");
 const badge=selected?<ProjectBadge slug={selected.slug} badge={selected.badge}/>:<span className="grid size-8 shrink-0 place-items-center rounded-lg bg-md-secondary-container text-md-on-secondary-container"><FolderPlus className="size-5" aria-hidden="true"/></span>;
 const text=variant==="rail"&&compact?"sr-only":variant==="rail"?"line-clamp-2 max-w-full break-words text-center":"min-w-0 flex-1 truncate font-medium";
 if(!selected)return <div className={root} data-project-context={variant}><GuardedWorkspaceLink href={projectCreationHref(current)} prefetch={false} title="Create project" aria-label="Create project" className={style}>{badge}<span className={text}>Create project</span></GuardedWorkspaceLink></div>;
 const names=new Map<string,number>();for(const p of projects)names.set(p.title,(names.get(p.title)??0)+1);
 const articleWorkspace=/^\/projects\/[^/]+\/(?:articles(?:\/|$)|commentary\/[^/]+\/\d+\/introductions(?:\/|$))/.test(pathname);
 const projectHref=(item:ReaderProject)=>pathname==="/review"?`/review?project=${encodeURIComponent(item.slug)}`:articleWorkspace?`/projects/${encodeURIComponent(item.slug)}/articles`:current?projectPassageHref(item.slug,current.book,current.chapter,current.verse):item.slug===resumeSlug&&resumeHref?.startsWith(`/projects/${encodeURIComponent(item.slug)}/commentary/`)?resumeHref:projectPassageHref(item.slug,"genesis",1);
 return <div className={root} data-project-context={variant}>
  <button ref={trigger} type="button" title={label} aria-label={label} aria-haspopup="dialog" aria-expanded={open} aria-controls={id} className={style} onClick={()=>setOpen(true)}>{variant==="rail"?<span className="flex items-center gap-0.5">{badge}{!compact&&<ChevronDown className="size-3 shrink-0 text-fg-secondary" aria-hidden="true"/>}</span>:badge}<span className={text}>{selected.title}</span>{variant!=="rail"&&<ChevronDown className="size-3.5 shrink-0 text-fg-secondary" aria-hidden="true"/>}</button>
  <dialog ref={dialog} id={id} aria-labelledby={id+"-title"} className={`dx-scroll fixed m-0 max-h-[75dvh] overflow-auto overscroll-contain bg-md-dialog p-2 text-fg-primary shadow-xl ${variant!=="rail"?"backdrop:bg-scrim/45 inset-x-0 bottom-0 top-auto mx-auto w-full max-w-lg rounded-t-3xl pb-[max(0.75rem,env(safe-area-inset-bottom))]":"backdrop:bg-transparent inset-auto w-[min(20rem,calc(100vw-7rem))] rounded-2xl border border-border-subtle"}`}
   onKeyDown={e=>{if(e.key==="Escape")e.stopPropagation();}} onCancel={e=>{e.preventDefault();e.stopPropagation();close();}} onClose={()=>setOpen(false)} onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}}}>
   <header className="flex items-center justify-between gap-2 px-3"><h2 ref={heading} id={id+"-title"} tabIndex={-1} className="text-base font-semibold outline-none">Projects</h2><button type="button" aria-label="Close projects" onClick={()=>close()} className="grid size-11 place-items-center rounded-full hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><X className={iconClass} aria-hidden="true"/></button></header>
   <div className="grid gap-1">{projects.map(item=><div key={item.slug} className="flex min-w-0 items-center gap-1">
    <GuardedWorkspaceLink href={projectHref(item)} prefetch={false} aria-current={item.slug===selected.slug?"page":undefined} aria-label={reviewCounts[item.slug]?`${item.title}, ${reviewCounts[item.slug]} items need review`:undefined} className={choice+" flex-1 aria-[current=page]:bg-md-secondary-container"} onNavigate={()=>close(false)}><ProjectBadge slug={item.slug} badge={item.badge}/><span className="min-w-0 flex-1 wrap-anywhere">{item.title}</span>{!!reviewCounts[item.slug]&&<span aria-hidden="true" className="rounded-full bg-md-primary px-1.5 text-[11px] font-medium text-md-on-primary">{reviewCounts[item.slug]>99?"99+":reviewCounts[item.slug]}</span>}{item.slug===selected.slug&&<Check className="size-4 shrink-0" aria-hidden="true"/>}</GuardedWorkspaceLink>
    <GuardedWorkspaceLink href={`/projects/${encodeURIComponent(item.slug)}`} title={`View details for ${item.title}`} aria-label={`View details for ${item.title}${(names.get(item.title)??0)>1?` (${item.slug})`:""}`} className={choice+" min-w-11 justify-center px-0"} prefetch={false} onNavigate={()=>close(false)}><Ellipsis className={iconClass} aria-hidden="true"/></GuardedWorkspaceLink>
   </div>)}</div>
   <div className="mt-1 grid gap-1 border-t border-border-subtle pt-1"><GuardedWorkspaceLink href="/projects" prefetch={false} className={choice} onNavigate={()=>close(false)}><LayoutList className={iconClass} aria-hidden="true"/> Manage projects</GuardedWorkspaceLink><GuardedWorkspaceLink href={projectCreationHref(current)} prefetch={false} className={choice} onNavigate={()=>close(false)}><FolderPlus className={iconClass} aria-hidden="true"/> Create project</GuardedWorkspaceLink></div>
  </dialog>
 </div>;
}
export function WorkspaceProjectHeader(props:ContextProps&{reviewCounts?:Record<string,number>}){const {pathname,selected}=useWorkspaceProject(props);return <ProjectContextControl {...props} pathname={pathname} selected={selected} variant="mobile" reviewCounts={props.reviewCounts}/>;}
