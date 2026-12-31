"use client";
import {semanticIcons, projectDestinationIcons} from "@/app/components/semantic-icons";
import {ProfileAvatar} from "./profile-avatar";
import type {Avatar} from "@/lib/avatar";

import { ChevronRight, Ellipsis, House, LockKeyhole, LogIn, X, type LucideIcon } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { ReviewCountBadge } from "./review-count-badge";
import { sheetHeaderClass, sheetSurfaceClass } from "./dialog-surface";
import { GuardedWorkspaceLink } from "./guarded-workspace-link";
import { isResourcesPath, RESOURCES_HREF, isMarketingPath, type ProjectDestination, type ProjectNavigationGroup } from "@/lib/project-navigation";

type Destination = {label:string; icon:LucideIcon; href?:string; current?:boolean};
const icons=projectDestinationIcons;
const tab="group relative flex min-h-11 min-w-0 items-center justify-center rounded-full text-fg-secondary hover:bg-md-surface-high aria-[current=page]:bg-md-surface-high aria-[current=page]:text-fg-primary aria-[current=page]:ring-1 aria-[current=page]:ring-border-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring";
/** Icons only: the name is always there for screen readers, on hover, and beside the icon in keyboard focus. */
const hint="pointer-events-none absolute bottom-full mb-2 rounded-lg bg-inverted px-2 py-1 text-xs whitespace-nowrap text-fg-inverted opacity-0 shadow-lg group-focus-visible:opacity-100";
const bar="fixed inset-x-2 bottom-[calc(0.5rem+env(safe-area-inset-bottom))] z-20 mx-auto grid w-auto max-w-xl gap-0.5 rounded-full border border-border-subtle bg-md-dialog p-1 shadow-lg xl:hidden";
const row="flex min-h-12 w-full min-w-0 items-center gap-3 rounded-xl px-3 py-2 text-start text-sm text-fg-primary hover:bg-md-surface-high aria-[current=page]:bg-md-secondary-container focus-visible:outline-2 focus-visible:outline-focus-ring";

/** A stable destination bar, with a single native sheet for secondary routes.
 * The signed-in bar always exposes all five destinations; a review badge is shown only for an authoritative queue. */
export function MobileWorkspaceNavigation({primary,pathname,profileCurrent,settingsCurrent,ownerAvatar,guest=false,onCreateProject}: {onCreateProject?:(trigger:HTMLButtonElement)=>void|Promise<void>;primary:ProjectNavigationGroup;pathname:string;profileCurrent:boolean;settingsCurrent:boolean;ownerAvatar?:Avatar|null;guest?:boolean}) {
  const [sheet,setSheet]=useState<"more"|null>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const title=useRef<HTMLHeadingElement>(null);
  const id=useId();
  const reader=primary.destinations.find(d=>d.id==="reader")!;
  const research=primary.destinations.find(d=>d.id==="research")!;
  const review=primary.destinations.find(d=>d.id==="review");
  const articles=primary.destinations.find(d=>d.id==="articles")!;
  const notifications:ProjectDestination={id:"review",label:"Notifications",href:review?.href??"/review",current:review?.current??(pathname==="/review"||pathname==="/review/project-updates"),badge:review?.badge,attentionLabel:review?.attentionLabel?.replace(/^Review/,"Notifications")};
  const moreItems:Destination[]=guest?[{label:"Create project",icon:semanticIcons.addProject,href:"/projects/new",current:pathname==="/projects/new"},{label:"Settings",icon:semanticIcons.settings,href:"/settings",current:settingsCurrent},{label:"Log in",icon:LogIn,href:"/login",current:pathname==="/login"||pathname==="/register"}]:[{label:"View profile",icon:semanticIcons.profile,href:"/profile/view",current:profileCurrent},{label:"Account",icon:semanticIcons.profile,href:"/settings?section=account"},{label:"Settings",icon:semanticIcons.settings,href:"/settings?section=security",current:settingsCurrent}];
  const moreCurrent=moreItems.some(d=>d.current);
  function close(restore=true){dialog.current?.close();setSheet(null);if(restore)requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));}
  function open(next:"more",from:HTMLButtonElement){trigger.current=from;setSheet(next);}
  useEffect(()=>{const el=dialog.current;if(!sheet||!el)return;if(!el.open)el.showModal();title.current?.focus({preventScroll:true});},[sheet]);
  useEffect(()=>{dialog.current?.close();},[pathname]);
  useEffect(()=>{const media=matchMedia("(min-width:1280px)");const change=()=>{if(media.matches)dialog.current?.close();};media.addEventListener("change",change);return()=>media.removeEventListener("change",change);},[]);
  const tabContent=(Icon:LucideIcon,label:string,current?:boolean,disabled?:boolean,badge?:number)=><>
    {label==="Profile"&&ownerAvatar?<ProfileAvatar style={ownerAvatar} variant="navigation"/>:<span className={`relative flex size-8 items-center justify-center rounded-full ${current?"[--review-badge-keyline:var(--md-sys-color-surface-high)]":"[--review-badge-keyline:var(--md-sys-color-surface-container)] group-hover:[--review-badge-keyline:var(--md-sys-color-surface-high)]"}`}>
      <span data-review-icon={label==="Notifications"?"":undefined} className="relative inline-flex size-5 items-center justify-center">
        <Icon className="size-5" aria-hidden="true"/><ReviewCountBadge count={badge} overIcon/>
      </span>
      {disabled&&<LockKeyhole className="absolute end-0 top-0 size-3" aria-hidden="true"/>}
    </span>}<span className={hint}>{label}</span>
  </>;
  const direct=(d:ProjectDestination)=>{
    const invite=!guest&&!d.href&&!!onCreateProject&&(d.id==="reader"||d.id==="articles");
    return d.href?<GuardedWorkspaceLink href={d.href} prefetch={false} title={d.label} className={tab} aria-label={d.attentionLabel??(d.badge?`${d.label}, ${d.badge} items need review`:undefined)} aria-current={d.current?"page":undefined}>{tabContent(guest&&d.id==="reader"?semanticIcons.books:d.id==="review"?semanticIcons.notifications:icons[d.id],d.label,d.current,false,d.badge)}</GuardedWorkspaceLink>:<button type="button" className={tab+(invite?"":" opacity-60")} disabled={!invite} aria-disabled={invite?undefined:true} aria-haspopup={invite?"dialog":undefined} title={d.label} aria-label={invite?`${d.label}, requires a project`:`${d.label} unavailable`} onClick={invite?e=>void onCreateProject?.(e.currentTarget):undefined}>{tabContent(icons[d.id],d.label,false,true)}</button>;
  };
  return <>
    <nav data-global-navigation={isMarketingPath(pathname)?undefined:""} data-global-nav-mobile data-project-navigation="compact" data-mobile-workspace-bar aria-label="Workspace navigation" className={bar+(guest?" grid-cols-4":" grid-cols-5")}>
      {guest&&<GuardedWorkspaceLink href="/" prefetch={false} title="Home" className={tab} aria-current={pathname==="/"?"page":undefined}>{tabContent(House,"Home",pathname==="/")}</GuardedWorkspaceLink>}
      {guest?<>{direct(reader)}{direct(research)}</>:<>{direct(research)}{direct(articles)}{direct(reader)}{direct(notifications)}</>}
      <button type="button" title={guest?"More":"Profile"} aria-label={guest?"More":"Profile"} className={tab} aria-current={moreCurrent?"page":undefined} aria-haspopup="dialog" aria-expanded={sheet==="more"} aria-controls={sheet==="more"?id:undefined} onClick={e=>open("more",e.currentTarget)}>{tabContent(guest?Ellipsis:semanticIcons.profile,guest?"More":"Profile",moreCurrent)}</button>
    </nav>
    <dialog id={id} ref={dialog} aria-labelledby={`${id}-title`} className={sheetSurfaceClass+" max-h-[75dvh] px-3"} onCancel={e=>{e.preventDefault();close();}} onClose={()=>setSheet(null)} onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientY<r.top||e.clientX<r.left||e.clientX>r.right)close();}}}>
      <div className={sheetHeaderClass+" flex items-center justify-between gap-2 px-2"}><h2 ref={title} tabIndex={-1} id={`${id}-title`} className="text-lg font-semibold outline-none">{guest?"More":"Profile"}</h2><button type="button" aria-label="Close navigation" className="grid size-11 place-items-center rounded-full hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring" onClick={()=>close()}><X className="size-5" aria-hidden="true"/></button></div>
      <nav aria-label={guest?"More navigation":"Profile navigation"} className="grid gap-1">
        {sheet&&moreItems.map(({label,icon:Icon,href,current})=>href?<GuardedWorkspaceLink key={label} href={href} prefetch={false} className={row} aria-current={current?"page":undefined} onNavigate={()=>close(false)}>{label==="View profile"&&ownerAvatar?<ProfileAvatar style={ownerAvatar} className="size-7"/>:<Icon className="size-5 shrink-0" aria-hidden="true"/>}<span className="min-w-0 flex-1">{label}</span><ChevronRight className="size-4 shrink-0 text-fg-secondary rtl:rotate-180" aria-hidden="true"/></GuardedWorkspaceLink>:<button key={label} type="button" disabled aria-disabled="true" aria-label={`${label} unavailable`} className={row+" opacity-60"}><Icon className="size-5 shrink-0" aria-hidden="true"/><span className="flex-1">{label}</span><LockKeyhole className="size-4" aria-hidden="true"/></button>)}
      </nav>
    </dialog>
  </>;
}

export function GuestMobileWorkspaceNavigation({pathname}:{pathname:string}){
 const reader=pathname.startsWith("/read"),research=isResourcesPath(pathname);
 return <MobileWorkspaceNavigation guest pathname={pathname} profileCurrent={false} settingsCurrent={pathname.startsWith("/settings")}
  primary={{label:"Workspace destinations",destinations:[{id:"reader",label:"Read",href:"/read",current:reader},{id:"research",label:"Resources",href:RESOURCES_HREF,current:research}]}}/>;
}
