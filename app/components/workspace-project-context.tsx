"use client";

import { ChevronDown, Ellipsis, FolderPlus, LayoutList, Mail, X } from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { PROJECT_READER_SELECTION, PROJECT_RESUME_CHANGED, parseProjectResumePosition, projectResumePositionHref, projectCreationHref, projectPassageHref, workspaceProjectCookieName, type ReaderProject } from "@/lib/project-passage";
import {parseSectionTarget,sectionProjectHref} from "@/lib/project-section-translation";
import { notificationsHref } from "@/lib/notifications";
import { parseVerseQuery } from "@/lib/reader-types";
import { anchoredSurfaceClass, sheetHeaderClass, sheetSurfaceClass } from "./dialog-surface";
import { ProjectBadge } from "./project-badge";
import { GuardedWorkspaceLink } from "./guarded-workspace-link";

const memoryStorage=new Map<string,string>();
export function readWorkspaceStorage(key:string){try{return localStorage.getItem(key)??memoryStorage.get(key)??"";}catch{return memoryStorage.get(key)??"";}}
export function writeWorkspaceStorage(key:string,value:string){if(readWorkspaceStorage(key)===value)return;memoryStorage.set(key,value);try{localStorage.setItem(key,value);}catch{/* optional */}window.dispatchEvent(new Event("dx-workspace-rail"));}
export function subscribeWorkspaceStorage(listener:()=>void){window.addEventListener("dx-workspace-rail",listener);window.addEventListener("storage",listener);return()=>{window.removeEventListener("dx-workspace-rail",listener);window.removeEventListener("storage",listener);};}
export const emptyWorkspaceStorage=()=>"";
function subscribeProjectResume(listener:()=>void){window.addEventListener(PROJECT_RESUME_CHANGED,listener);return()=>window.removeEventListener(PROJECT_RESUME_CHANGED,listener);}
function readProjectResume(storageKey:string){
 const prefix=storageKey.replace(/:rail$/,"")+"=";
 return document.cookie.split("; ").find(item=>item.startsWith(prefix))?.slice(prefix.length)??"";
}
const subscribeHydration=()=>()=>{};
const hydrated=()=>true,serverHydrated=()=>false;

export type ContextProps={projects:readonly ReaderProject[];resumeSlug:string|null;resumeHref:string|null;activeSlug?:string|null;storageKey:string;initialPath:string;invitationCount?:number};
export function useWorkspaceProject({projects,resumeSlug,resumeHref,activeSlug,storageKey,initialPath}:ContextProps){
 const live=usePathname(),query=useSearchParams(),ready=useSyncExternalStore(subscribeHydration,hydrated,serverHydrated);
 const pathname=ready?(live??initialPath):initialPath;
 const stored=useSyncExternalStore(subscribeWorkspaceStorage,()=>readWorkspaceStorage(storageKey+":project"),emptyWorkspaceStorage);
 const reviewProject=pathname==="/review"?query.get("project"):null;
 const routeProject=projects.find(p=>p.slug===reviewProject||pathname===`/projects/${encodeURIComponent(p.slug)}`||pathname.startsWith(`/projects/${encodeURIComponent(p.slug)}/`));
 const selected=routeProject??projects.find(p=>p.slug===stored)??projects.find(p=>p.slug===activeSlug)??projects.find(p=>p.slug===resumeSlug)??projects[0];
 useEffect(()=>{if(routeProject)writeWorkspaceStorage(storageKey+":project",routeProject.slug);},[routeProject,storageKey]);
 useEffect(()=>{
  if(!ready||!selected)return;
  const name=workspaceProjectCookieName(storageKey.replace(/:rail$/,"")), value=selected.slug;
  if(!/^[a-z0-9-]{1,64}$/.test(value)||!name.startsWith("dx-active-project-"))return;
  if(!document.cookie.split("; ").includes(name+"="+value))document.cookie=`${name}=${value}; Path=/; Max-Age=15552000; SameSite=Lax${location.protocol==="https:"?"; Secure":""}`;
 },[ready,selected,storageKey]);
 const rawResume=useSyncExternalStore(subscribeProjectResume,()=>readProjectResume(storageKey),emptyWorkspaceStorage);
 const position=parseProjectResumePosition(rawResume);
 const activeResumeHref=position&&selected?.slug===position.project?projectResumePositionHref(position):
   selected?.slug===resumeSlug?resumeHref??selected?.sectionStartHref??null:selected?.sectionStartHref??null;
 return {pathname,selected,ready,activeResumeHref};
}
type Passage={book:string;chapter:number;verse?:number};
type Selection=Passage&{pathname:string;requested:string|null};
const choice="flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-3 py-2 text-sm text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring";
const iconClass="size-5 shrink-0";
export function ProjectContextControl({projects,selected,pathname,resumeSlug,resumeHref,variant,compact=false,invitationCount=0}:{
 projects:readonly ReaderProject[];selected?:ReaderProject;pathname:string;resumeSlug:string|null;resumeHref:string|null;variant:"mobile"|"rail"|"pane";compact?:boolean;invitationCount?:number;
}){
 const query=useSearchParams(),[open,setOpen]=useState(false),[visiblePassage,setVisiblePassage]=useState<Selection|null>(null);
 const reviewProjectKey=query.get("project");
 const id=useId(),dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null),heading=useRef<HTMLHeadingElement>(null);
 const route=/^(?:\/read|\/projects\/[^/]+\/commentary)\/([^/]+)\/(\d+)$/.exec(pathname);
 const current=visiblePassage?.pathname===pathname&&visiblePassage.requested===query.get("v")?visiblePassage:route?{book:route[1],chapter:Number(route[2]),verse:parseVerseQuery(query.get("v")??undefined)?.start}:undefined;
 const label=selected?`Project menu, current: ${selected.title}${invitationCount?`, ${invitationCount} pending project invitations`:""}`:`Project menu, no current project${invitationCount?`, ${invitationCount} pending project invitations`:""}`;
 useEffect(()=>{function choose(e:Event){setVisiblePassage((e as CustomEvent<Selection>).detail);}window.addEventListener(PROJECT_READER_SELECTION,choose);return()=>window.removeEventListener(PROJECT_READER_SELECTION,choose);},[]);
 useEffect(()=>{dialog.current?.close();},[pathname,reviewProjectKey]);
 useEffect(()=>{if(!open)return;const el=dialog.current;if(el&&!el.open){el.showModal();if(variant==="rail"){const b=trigger.current?.getBoundingClientRect();if(b){el.style.top=`${Math.min(b.top,innerHeight/2)}px`;if(getComputedStyle(trigger.current!).direction==="rtl")el.style.right=`${innerWidth-b.left+8}px`;else el.style.left=`${b.right+8}px`;}}heading.current?.focus({preventScroll:true});}},[open,variant]);
 useEffect(()=>{const mq=matchMedia("(min-width:1280px)");const change=()=>{if((variant==="rail")!==mq.matches)dialog.current?.close();};mq.addEventListener("change",change);return()=>mq.removeEventListener("change",change);},[variant]);
 function close(restore=true){dialog.current?.close();setOpen(false);if(restore)requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));}
 const root=variant==="mobile"?"xl:hidden shrink-0":variant==="pane"?(compact?"shrink-0 md:hidden":"min-w-0 md:hidden"):"px-1.5 py-1 border-b border-border-subtle";
 const base="flex min-h-11 w-full min-w-0 items-center gap-2 rounded-xl text-sm text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring";
 const isIconOnly=variant==="mobile"||(variant==="rail"&&compact);
 const style=variant==="mobile"?"inline-flex min-h-12 w-15 shrink-0 items-center justify-center gap-0.5 rounded-xl bg-transparent px-1 text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring":variant==="rail"?(compact?base+" justify-center px-1 py-1.5":base+" justify-start px-2 text-start"):variant==="pane"&&compact?"inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-xl px-1 text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring":base+" px-2 text-start"+(variant==="pane"?" text-xs":"");
 const badge=selected?<ProjectBadge slug={selected.slug} name={selected.title} badge={selected.badge} size={variant==="mobile"?"switcher":"normal"}/>:<span className={"grid shrink-0 place-items-center rounded-lg bg-md-surface-high text-fg-primary "+(variant==="mobile"?"size-9":"size-8")}><FolderPlus className="size-5" aria-hidden="true"/></span>;
 const text=variant==="mobile"||((variant==="rail"||variant==="pane")&&compact)?"sr-only":"min-w-0 flex-1 truncate font-medium";
 const sectionMatch=/^\/(?:read|projects\/[^/]+)\/sections\/([a-z0-9-]+)\/(.+)$/.exec(pathname);
 const sectionContext=sectionMatch?parseSectionTarget(sectionMatch[1],sectionMatch[2]):null;
 if(variant!=="mobile"&&!selected&&invitationCount>0)return <div className={root} data-project-context={variant}><GuardedWorkspaceLink href="/projects#invitations" prefetch={false} aria-label={`Project invitations, ${invitationCount} pending`} title="Project invitations" className={style}><span className="relative grid size-8 shrink-0 place-items-center rounded-lg bg-md-secondary-container text-md-on-secondary-container"><Mail className="size-5" aria-hidden="true"/>{variant==="rail"&&compact&&<span className="absolute -end-0.5 -top-0.5 rounded-full bg-inverted px-1 text-[10px] font-medium text-fg-inverted">{invitationCount>99?"99+":invitationCount}</span>}</span><span className={text}>Invitations</span>{(variant!=="rail"||!compact)&&<span className="rounded-full bg-inverted px-1.5 text-xs text-fg-inverted">{invitationCount>99?"99+":invitationCount}</span>}</GuardedWorkspaceLink></div>;
 if(variant!=="mobile"&&!selected)return <div className={root} data-project-context={variant}><GuardedWorkspaceLink href={projectCreationHref(current)} prefetch={false} title="Create project" aria-label="Create project" className={style}>{badge}<span className={text}>Create project</span></GuardedWorkspaceLink></div>;
 const names=new Map<string,number>();for(const p of projects)names.set(p.title,(names.get(p.title)??0)+1);
 const otherProjects=projects.filter(item=>item.slug!==selected?.slug);
 const sectionHeading="px-3 pt-1 text-xs font-medium text-fg-secondary";
 const articleWorkspace=/^\/projects\/[^/]+\/(?:articles(?:\/|$)|commentary\/[^/]+\/\d+\/introductions(?:\/|$))/.test(pathname);
 const projectHref=(item:ReaderProject)=>pathname==="/review"?notificationsHref({project:item.slug,tab:query.get("tab")==="social"?"social":"project",scope:"project",attention:query.get("attention")==="1"}):articleWorkspace?`/projects/${encodeURIComponent(item.slug)}/articles`:sectionContext?sectionProjectHref(item.slug,sectionContext.work,sectionContext.segments):item.sectionStartHref??(current?projectPassageHref(item.slug,current.book,current.chapter,current.verse):item.slug===resumeSlug&&resumeHref?.startsWith(`/projects/${encodeURIComponent(item.slug)}/commentary/`)?resumeHref:projectPassageHref(item.slug,"genesis",1));
 return <div className={root} data-project-context={variant}>
  <button ref={trigger} type="button" title={label} aria-label={label} aria-haspopup="dialog" aria-expanded={open} aria-controls={id} className={style} onClick={()=>setOpen(true)}><span className="relative inline-flex shrink-0">{badge}{invitationCount>0&&isIconOnly&&<span aria-hidden="true" className="absolute -end-0.5 -top-0.5 rounded-full bg-inverted px-1 text-[10px] font-medium text-fg-inverted">{invitationCount>99?"99+":invitationCount}</span>}</span><span className={text}>{selected?.title??"Projects"}</span>{invitationCount>0&&!isIconOnly&&<span aria-hidden="true" className="rounded-full bg-inverted px-1.5 text-xs text-fg-inverted">{invitationCount>99?"99+":invitationCount}</span>}{(!isIconOnly||variant==="mobile")&&<ChevronDown className={(variant==="mobile"?"size-3":"size-3.5")+" shrink-0 text-fg-secondary"} aria-hidden="true"/>}</button>
  <dialog ref={dialog} id={id} aria-labelledby={id+"-title"} className={`max-h-[75dvh] px-2 ${variant!=="rail"?sheetSurfaceClass:`dx-scroll fixed inset-auto m-0 w-[min(20rem,calc(100vw-7rem))] overscroll-contain pb-2 ${anchoredSurfaceClass}`}`}
   onKeyDown={e=>{if(e.key==="Escape")e.stopPropagation();}} onCancel={e=>{e.preventDefault();e.stopPropagation();close();}} onClose={()=>setOpen(false)} onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}}}>
   {/* Every page holds this menu more than once, so its project list is built only while it is open. */}
   {open&&<>
   <header className={sheetHeaderClass+" flex items-center justify-between gap-2 px-3"}><h2 ref={heading} id={id+"-title"} tabIndex={-1} className="text-base font-semibold outline-none">Projects</h2><button type="button" aria-label="Close projects" onClick={()=>close()} className="grid size-11 place-items-center rounded-full hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><X className={iconClass} aria-hidden="true"/></button></header>
   {selected&&<section aria-labelledby={id+"-current"}>
    <h3 id={id+"-current"} className={sectionHeading}>Current project</h3>
    <div className="flex min-w-0 items-center gap-1" data-current-project={selected.slug}>
     <div aria-current="true" className="flex min-h-11 min-w-0 flex-1 items-center gap-2 px-3 py-2 text-sm">
      <ProjectBadge slug={selected.slug} name={selected.title} badge={selected.badge}/><span className="min-w-0 flex-1 wrap-anywhere font-medium">{selected.title}</span>
      {!!selected.reviewAttention&&<span className="shrink-0 rounded-full bg-inverted px-1.5 py-0.5 text-xs text-fg-inverted" data-review-attention={selected.reviewAttention}><span aria-hidden="true">{selected.reviewAttention>99?"99+":selected.reviewAttention}</span><span className="sr-only">{selected.reviewAttention} {selected.reviewAttention===1?"item":"items"} need review</span></span>}
     </div>
     <GuardedWorkspaceLink href={`/projects/${encodeURIComponent(selected.slug)}`} title={`View details for ${selected.title}`} aria-label={`View details for ${selected.title}${(names.get(selected.title)??0)>1?` (${selected.slug})`:""}`} className={choice+" min-w-11 justify-center px-0"} prefetch={false} onNavigate={()=>close(false)}><Ellipsis className={iconClass} aria-hidden="true"/></GuardedWorkspaceLink>
    </div>
   </section>}
   {otherProjects.length>0&&<section aria-labelledby={id+"-switch"} className="mt-1 border-t border-border-subtle pt-1">
    <h3 id={id+"-switch"} className={sectionHeading}>Switch project</h3>
    <div className="grid gap-1">{otherProjects.map(item=><div key={item.slug} className="flex min-w-0 items-center gap-1">
     <GuardedWorkspaceLink href={projectHref(item)} prefetch={false} aria-label={item.reviewAttention?`${item.title}, ${item.reviewAttention} ${item.reviewAttention===1?"item":"items"} need review`:undefined} className={choice+" flex-1"} onNavigate={()=>close(false)}><ProjectBadge slug={item.slug} name={item.title} badge={item.badge}/><span className="min-w-0 flex-1 wrap-anywhere">{item.title}</span>{!!item.reviewAttention&&<span className="shrink-0 rounded-full bg-inverted px-1.5 py-0.5 text-xs text-fg-inverted" aria-hidden="true" data-review-attention={item.reviewAttention}>{item.reviewAttention>99?"99+":item.reviewAttention}</span>}</GuardedWorkspaceLink>
     <GuardedWorkspaceLink href={`/projects/${encodeURIComponent(item.slug)}`} title={`View details for ${item.title}`} aria-label={`View details for ${item.title}${(names.get(item.title)??0)>1?` (${item.slug})`:""}`} className={choice+" min-w-11 justify-center px-0"} prefetch={false} onNavigate={()=>close(false)}><Ellipsis className={iconClass} aria-hidden="true"/></GuardedWorkspaceLink>
    </div>)}</div>
   </section>}
   <section aria-labelledby={id+"-manage"} className="mt-1 grid gap-1 border-t border-border-subtle pt-1">
    <h3 id={id+"-manage"} className={sectionHeading}>Manage</h3>
    {invitationCount>0&&<GuardedWorkspaceLink href="/projects#invitations" prefetch={false} className={choice} onNavigate={()=>close(false)}><Mail className={iconClass} aria-hidden="true"/><span className="flex-1">Project invitations</span><span className="rounded-full bg-inverted px-1.5 text-xs text-fg-inverted">{invitationCount>99?"99+":invitationCount}</span></GuardedWorkspaceLink>}
    <GuardedWorkspaceLink href="/projects" prefetch={false} className={choice} onNavigate={()=>close(false)}><LayoutList className={iconClass} aria-hidden="true"/> Project manager</GuardedWorkspaceLink>
    <GuardedWorkspaceLink href={projectCreationHref(current)} prefetch={false} className={choice} onNavigate={()=>close(false)}><FolderPlus className={iconClass} aria-hidden="true"/> Create new project</GuardedWorkspaceLink>
   </section>
   </>}
  </dialog>
 </div>;
}
export function WorkspaceProjectHeader(props:ContextProps){const {pathname,selected}=useWorkspaceProject(props);return <ProjectContextControl {...props} pathname={pathname} selected={selected} variant="mobile"/>;}
