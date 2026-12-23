"use client";
import {ProfileAvatar} from "./profile-avatar";
import type {AvatarSelection} from "@/lib/avatar-selection";

import { BookOpen, ChevronRight, Ellipsis, FileDown, Files, FolderOpen, FolderPlus, House, Library, Lock, LogIn, MessageSquareCheck, NotebookPen, Search, Settings, SquarePen, UserRound, X, type LucideIcon } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { ReviewCountBadge } from "./review-count-badge";
import { GuardedWorkspaceLink } from "./guarded-workspace-link";
import { isResearchResourcePath, type ProjectDestination, type ProjectNavigationGroup } from "@/lib/project-navigation";

type Destination = {label:string; icon:LucideIcon; href?:string; current?:boolean};
const icons: Record<ProjectDestination["id"],LucideIcon>={reader:SquarePen,articles:Files,overview:FolderOpen,research:Search,review:MessageSquareCheck,export:FileDown,texts:BookOpen,resources:Library,notebook:NotebookPen};
const toItem=(d:ProjectDestination):Destination=>({...d,icon:icons[d.id]});
const tab="group flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] leading-tight text-fg-secondary aria-[current=page]:font-semibold aria-[current=page]:text-fg-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring";
const bar="fixed inset-x-0 bottom-0 z-20 grid border-t border-border-subtle bg-md-surface-container px-1 pt-0.5 pb-[env(safe-area-inset-bottom)] xl:hidden";
const row="flex min-h-12 w-full min-w-0 items-center gap-3 rounded-xl px-3 py-2 text-start text-sm text-fg-primary hover:bg-md-surface-high aria-[current=page]:bg-md-secondary-container focus-visible:outline-2 focus-visible:outline-focus-ring";

/** A stable destination bar, with separate native sheets for nested routes.
 * Review is deliberately not rendered until the real queue is available. */
export function MobileWorkspaceNavigation({primary,secondary,pathname,profileCurrent,settingsCurrent,ownerAvatar,guest=false}: {primary:ProjectNavigationGroup;secondary:ProjectNavigationGroup;pathname:string;profileCurrent:boolean;settingsCurrent:boolean;ownerAvatar?:AvatarSelection|null;guest?:boolean}) {
  const [sheet,setSheet]=useState<"research"|"more"|null>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const title=useRef<HTMLHeadingElement>(null);
  const id=useId();
  const reader=primary.destinations.find(d=>d.id==="reader")!;
  const research=primary.destinations.find(d=>d.id==="research")!;
  const review=primary.destinations.find(d=>d.id==="review");
  const moreItems:Destination[]=guest?[{label:"Create project",icon:FolderPlus,href:"/projects/new",current:pathname==="/projects/new"},{label:"Settings",icon:Settings,href:"/settings",current:settingsCurrent},{label:"Log in",icon:LogIn,href:"/login",current:pathname==="/login"||pathname==="/register"}]:[...primary.destinations.filter(d=>d.id==="articles"||d.id==="export").map(toItem),{label:"Profile",icon:UserRound,href:"/profile/view",current:profileCurrent},{label:"Settings",icon:Settings,href:"/settings",current:settingsCurrent}];
  const moreCurrent=moreItems.some(d=>d.current);
  function close(restore=true){dialog.current?.close();setSheet(null);if(restore)requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));}
  function open(next:"research"|"more",from:HTMLButtonElement){trigger.current=from;setSheet(next);}
  useEffect(()=>{const el=dialog.current;if(!sheet||!el)return;if(!el.open)el.showModal();title.current?.focus({preventScroll:true});},[sheet]);
  useEffect(()=>{dialog.current?.close();},[pathname]);
  useEffect(()=>{const media=matchMedia("(min-width:1280px)");const change=()=>{if(media.matches)dialog.current?.close();};media.addEventListener("change",change);return()=>media.removeEventListener("change",change);},[]);
  const tabContent=(Icon:LucideIcon,label:string,current?:boolean,disabled?:boolean,badge?:number)=><>
    <span className={`relative flex h-8 w-14 max-w-full items-center justify-center rounded-full ${current?"bg-md-secondary-container text-md-on-secondary-container [--review-badge-keyline:var(--md-sys-color-secondary-container)]":"[--review-badge-keyline:var(--md-sys-color-surface-container)] group-hover:bg-md-surface-high group-hover:[--review-badge-keyline:var(--md-sys-color-surface-high)]"}`}>
      <span data-review-icon={label==="Review"?"":undefined} className="relative inline-flex size-5 items-center justify-center">
        <Icon className="size-5" aria-hidden="true"/><ReviewCountBadge count={badge} overIcon/>
      </span>
      {disabled&&<Lock className="absolute end-0 top-0 size-3" aria-hidden="true"/>}
    </span><span className="truncate max-w-full">{label}</span>
  </>;
  const direct=(d:ProjectDestination)=> d.href?<GuardedWorkspaceLink href={d.href} prefetch={false} className={tab} aria-label={d.attentionLabel??(d.badge?`${d.label}, ${d.badge} items need review`:undefined)} aria-current={d.current?"page":undefined}>{tabContent(guest&&d.id==="reader"?BookOpen:icons[d.id],d.label,d.current,false,d.badge)}</GuardedWorkspaceLink>:<button type="button" className={tab+" opacity-60"} disabled aria-disabled="true" aria-label={`${d.label} unavailable`}>{tabContent(icons[d.id],d.label,false,true)}</button>;
  return <>
    <nav data-global-navigation={pathname!=="/"?"":undefined} data-global-nav-mobile data-project-navigation="compact" data-mobile-workspace-bar aria-label="Workspace navigation" className={bar+(review||guest?" grid-cols-4":" grid-cols-3")}>
      {guest&&<GuardedWorkspaceLink href="/" prefetch={false} className={tab} aria-current={pathname==="/"?"page":undefined}>{tabContent(House,"Home",pathname==="/")}</GuardedWorkspaceLink>}
      {direct(reader)}
      <button type="button" className={tab} aria-current={research.current?"page":undefined} aria-haspopup="dialog" aria-expanded={sheet==="research"} aria-controls={sheet==="research"?id:undefined} onClick={e=>open("research",e.currentTarget)}>{tabContent(Search,"Research",research.current)}</button>
      {review&&direct(review)}
      <button type="button" className={tab} aria-current={moreCurrent?"page":undefined} aria-haspopup="dialog" aria-expanded={sheet==="more"} aria-controls={sheet==="more"?id:undefined} onClick={e=>open("more",e.currentTarget)}>{tabContent(Ellipsis,"More",moreCurrent)}</button>
    </nav>
    <dialog id={id} ref={dialog} aria-labelledby={`${id}-title`} className="dx-scroll fixed inset-x-0 bottom-0 top-auto m-0 mx-auto max-h-[75dvh] w-full max-w-lg overflow-auto overscroll-contain rounded-t-3xl bg-md-dialog p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-fg-primary shadow-lg backdrop:bg-scrim/45" onCancel={e=>{e.preventDefault();close();}} onClose={()=>setSheet(null)} onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientY<r.top||e.clientX<r.left||e.clientX>r.right)close();}}}>
      <div className="flex items-center justify-between gap-2 px-2"><h2 ref={title} tabIndex={-1} id={`${id}-title`} className="text-lg font-semibold outline-none">{sheet==="research"?"Research":"More"}</h2><button type="button" aria-label="Close navigation" className="grid size-11 place-items-center rounded-full hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring" onClick={()=>close()}><X className="size-5" aria-hidden="true"/></button></div>
      <nav aria-label={sheet==="research"?"Research navigation":"More navigation"} className="grid gap-1">
        {sheet&&(sheet==="research"?secondary.destinations.map(toItem):moreItems).map(({label,icon:Icon,href,current})=>href?<GuardedWorkspaceLink key={label} href={href} prefetch={false} className={row} aria-current={current?"page":undefined} onNavigate={()=>close(false)}>{label==="Profile"&&ownerAvatar?<ProfileAvatar style={ownerAvatar} className="size-7"/>:<Icon className="size-5 shrink-0" aria-hidden="true"/>}<span className="min-w-0 flex-1">{label}</span><ChevronRight className="size-4 shrink-0 text-fg-secondary rtl:rotate-180" aria-hidden="true"/></GuardedWorkspaceLink>:<button key={label} type="button" disabled aria-disabled="true" aria-label={`${label} unavailable`} className={row+" opacity-60"}><Icon className="size-5 shrink-0" aria-hidden="true"/><span className="flex-1">{label}</span><Lock className="size-4" aria-hidden="true"/></button>)}
      </nav>
    </dialog>
  </>;
}

export function GuestMobileWorkspaceNavigation({pathname}:{pathname:string}){
 const reader=pathname.startsWith("/read"),resource=isResearchResourcePath(pathname),research=pathname.startsWith("/browse")||resource;
 return <MobileWorkspaceNavigation guest pathname={pathname} profileCurrent={false} settingsCurrent={pathname.startsWith("/settings")}
  primary={{label:"Workspace destinations",destinations:[{id:"reader",label:"Read",href:"/read",current:reader},{id:"research",label:"Research",group:"research",current:research}]}}
  secondary={{label:"Research",destinations:[{id:"texts",label:"Texts",href:"/browse",current:research&&!resource},{id:"resources",label:"Resources",href:"/research/resources",current:resource},{id:"notebook",label:"Notebook"}]}}/>;
}
