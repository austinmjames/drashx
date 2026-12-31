"use client";
import {semanticIcons, projectDestinationIcons} from "@/app/components/semantic-icons";
import {ProfileAvatar} from "@/app/components/profile-avatar";
import {parseAvatar,type Avatar} from "@/lib/avatar";

import { ReviewCountBadge } from "@/app/components/review-count-badge";


import { useRouter, useSearchParams } from "next/navigation";
import { ProjectContextControl, useWorkspaceProject } from "@/app/components/workspace-project-context";
import {projectCreationHref,type ReaderProject} from "@/lib/project-passage";
import {parseVerseQuery} from "@/lib/reader-types";
import { LockKeyhole } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ExpandCollapse } from "@/app/components/expand-collapse";
import { MobileWorkspaceNavigation } from "@/app/components/mobile-workspace-navigation";
import { CustomizeSidebar, pinResourcesLabel, pinnedResourceIcons, usePinnedResources } from "@/app/components/pinned-resources";
import { atResource } from "@/lib/pinned-resources";
import { GuardedWorkspaceLink,useWorkspaceNavigation } from "@/app/components/guarded-workspace-link";
import {useActionConfirmation} from "@/app/components/action-confirmation";
import {useRouteFeedback} from "@/app/components/route-feedback";
import { isMarketingPath, projectNavigationGroups } from "@/lib/project-navigation";

type RailTooltip = { label: string; top: number; left?: number; right?: number };

const tileBase = "group relative inline-flex w-full min-w-0 items-center rounded-xl font-normal leading-tight text-fg-secondary focus-visible:outline-2 focus-visible:outline-focus-ring";
const active = " hover:bg-md-surface-high aria-[current=page]:bg-md-surface-high aria-[current=page]:text-fg-primary aria-[current=page]:ring-1 aria-[current=page]:ring-border-subtle";
const icons=projectDestinationIcons;

export function ProjectNavigation({ projects, emptyConfirmed=false, resumeSlug, resumeHref, activeSlug, storageKey, ownerPublicHref,ownerAvatar, initialPath, reviewAttention, communityAttention, messageAttention=null, invitationCount=0 }: {
  projects: readonly ReaderProject[]; emptyConfirmed?:boolean; resumeSlug:string|null; resumeHref:string|null; activeSlug?:string|null; storageKey:string; ownerPublicHref:string|null; ownerAvatar?:Avatar|null; initialPath:string; reviewAttention:number|null; messageAttention?:number|null; communityAttention?:number|null; invitationCount?:number;
}) {
  const [avatarOverride,setAvatarOverride]=useState<{base:string;value:Avatar|null}|null>(null);
  const avatarBase=JSON.stringify(ownerAvatar??null);
  const visibleOwnerAvatar=avatarOverride?.base===avatarBase?avatarOverride.value:ownerAvatar;
  useEffect(()=>{
    const saved=(event:Event)=>{if(event instanceof CustomEvent&&event.detail&&Object.hasOwn(event.detail,"avatar"))setAvatarOverride({base:avatarBase,value:parseAvatar(event.detail.avatar)});};
    window.addEventListener("dx-avatar-saved",saved);
    return()=>window.removeEventListener("dx-avatar-saved",saved);
  },[avatarBase]);
  const {pathname,selected,activeResumeHref}=useWorkspaceProject({projects,resumeSlug,resumeHref,activeSlug,storageKey,initialPath});
  const query=useSearchParams(),router=useRouter();
  const slug=selected?.slug??null;
  const {confirm,confirmationDialog}=useActionConfirmation();
  const confirmNavigation=useWorkspaceNavigation(),{navigate}=useRouteFeedback();
  const canPromptForProject=emptyConfirmed&&projects.length===0;
  const startProject=async(trigger:HTMLButtonElement)=>{
    if(!canPromptForProject)return;
    setTooltip(null);
    const origin=location.href;
    if(!await confirm({title:"Create a project",description:"Create a project to start writing commentary and articles.",action:"Create project"},trigger)||location.href!==origin||!trigger.isConnected)return;
    if(!await confirmNavigation(document,trigger)||location.href!==origin||!trigger.isConnected)return;
    if(pathname==="/projects/new"){
      document.querySelector<HTMLElement>("main input[name=title]")?.focus();
      return;
    }
    const route=/^\/read\/([a-z0-9-]+)\/([1-9]\d{0,3})$/.exec(pathname);
    const href=projectCreationHref(route?{book:route[1],chapter:Number(route[2]),verse:parseVerseQuery(query.get("v")??undefined)?.start}:{});
    navigate(href);
  };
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
  // A new page load always starts at the compact rail; the layout persists during workspace navigation.
  const [wideCompact,setWideCompact]=useState(true);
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
  const [primary] = projectNavigationGroups({slug,pathname,articlesOpen:query.has("intro"),verse:query.get("v"),resumeHref:activeResumeHref,reviewAttention,communityAttention,messageAttention});

  const pins=usePinnedResources(),pinnedHere=pins.some(pin=>atResource(pin.href,pathname));
  function renderDesktopLinks() {
    const iconsOnly = wideCompact;
    const text = iconsOnly ? "sr-only" : "dx-nav-label min-w-0 truncate";
    const tile=tileBase+(iconsOnly?" min-h-12 flex-col justify-center gap-0.5 px-0.5 py-1.5 text-[11px]":" min-h-12 justify-start gap-3 px-3 py-1.5 text-sm");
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
    return <nav aria-label="Workspace navigation" id={`${menusId}-wide`}
      className="dx-scroll max-h-[60dvh] min-w-0 overflow-y-auto overscroll-contain p-1.5 border-t border-border-subtle xl:flex xl:min-h-0 xl:flex-1 xl:flex-col xl:max-h-none xl:overflow-hidden">
      <ul className={`grid min-w-0 gap-1 grid-cols-4 xl:grid-cols-1 xl:content-start xl:overflow-y-auto xl:min-h-0 xl:flex-1`}>
        {primary.destinations.filter(destination=>destination.id!=="overview").map(destination=>{
          const Icon=icons[destination.id];
          const invite=!destination.href&&canPromptForProject&&(destination.id==="reader"||destination.id==="articles");
          const content=<>
            <span data-review-icon={destination.id==="review"?"":undefined}
              className="relative inline-flex size-5 shrink-0 items-center justify-center [--review-badge-keyline:var(--md-sys-color-surface-container)] group-hover:[--review-badge-keyline:var(--md-sys-color-surface-high)] group-aria-[current=page]:[--review-badge-keyline:var(--md-sys-color-surface-high)]">
              <Icon className="size-5 shrink-0" aria-hidden="true"/>
              {iconsOnly&&<ReviewCountBadge count={destination.badge} overIcon/>}
            </span>
            {iconsOnly?<span className={text}>{destination.label}</span>:<span className="inline-flex min-w-0 items-center justify-start gap-1"><span className={text}>{destination.label}</span><ReviewCountBadge count={destination.badge}/></span>}
          </>;
          return <li key={destination.id} className="min-w-0" {...tooltipEvents(invite?`${destination.label}: Create a project`:!destination.href ? `${destination.label} unavailable` : destination.label)}>
            {destination.href ? <GuardedWorkspaceLink href={destination.href} prefetch={false}
              aria-current={destination.current&&!(destination.id==="research"&&pinnedHere)?"page":undefined} aria-label={destination.attentionLabel??(destination.badge?`${destination.label}, ${destination.badge} items need review`:undefined)} className={tile+active}
              onNavigate={()=>setTooltip(null)}>{content}</GuardedWorkspaceLink>
              : <button type="button" disabled={!invite&&!iconsOnly} aria-disabled={invite?undefined:true} aria-haspopup={invite?"dialog":undefined} aria-label={invite?`${destination.label}, requires a project`:`${destination.label} unavailable`} title={iconsOnly ? undefined : invite?`${destination.label}: Create a project`:`${destination.label} unavailable`}
                  onClick={invite?e=>void startProject(e.currentTarget):undefined} className={tile+(invite?active+" text-fg-secondary":" cursor-not-allowed text-fg-secondary opacity-65")}>
                  {content}<LockKeyhole className="absolute end-1 top-1 size-3" aria-hidden="true"/>
                </button>}
          </li>;
        })}
        {pins.map(({id,label,href})=>{const Icon=pinnedResourceIcons[id];return <li key={id} className="min-w-0" {...tooltipEvents(label)}>
          <GuardedWorkspaceLink href={href} prefetch={false} aria-current={atResource(href,pathname)?"page":undefined} className={tile+active} onNavigate={()=>setTooltip(null)}><Icon className="size-5 shrink-0" aria-hidden="true"/><span className={text}>{label}</span></GuardedWorkspaceLink>
        </li>;})}
      </ul>
      <div className="mt-auto shrink-0 py-1"><CustomizeSidebar compact={iconsOnly} className={tile+active} labelClassName={text} buttonProps={tooltipEvents(pinResourcesLabel)}/></div>
      <ul className="grid shrink-0 gap-1 border-t border-border-subtle pt-1">
        <li className="min-w-0" {...tooltipEvents("Profile")}>
          <GuardedWorkspaceLink href="/profile/view" prefetch={false} aria-current={pathname.startsWith("/profile")||pathname===ownerPublicHref?"page":undefined} className={tile+active} onNavigate={()=>setTooltip(null)}>{visibleOwnerAvatar?<ProfileAvatar style={visibleOwnerAvatar} variant="navigation" className="size-5"/>:<semanticIcons.profile className="size-5" aria-hidden="true"/>}<span className={text}>Profile</span></GuardedWorkspaceLink>
        </li>
        <li className="min-w-0" {...tooltipEvents("Settings")}><GuardedWorkspaceLink href="/settings" prefetch={false} aria-current={pathname.startsWith("/settings")?"page":undefined} className={tile+active} onNavigate={()=>setTooltip(null)}><semanticIcons.settings className="size-5" aria-hidden="true"/><span className={text}>Settings</span></GuardedWorkspaceLink></li>
      </ul>
    </nav>;
  }

  return <>
    <MobileWorkspaceNavigation onCreateProject={canPromptForProject?startProject:undefined} ownerAvatar={visibleOwnerAvatar} primary={primary} pathname={pathname} profileCurrent={pathname.startsWith("/profile")||pathname===ownerPublicHref} settingsCurrent={pathname.startsWith("/settings")}/>
    {/* Reserve the rail width in the document, but keep controls fixed to the viewport. */}
    {!isMarketingPath(pathname)&&<div data-global-navigation data-project-rail className={`hidden shrink-0 self-stretch xl:block ${wideCompact ? "w-14" : "w-52"}`}>
      <div data-project-navigation="wide" data-collapsed={wideCompact}
        className={`fixed bottom-0 start-0 top-[var(--site-header-height,5rem)] z-20 flex flex-col border-e border-border-subtle bg-md-surface-container ${wideCompact ? "w-14" : "w-52"}`}
        onKeyDown={event=>{
          if (event.key!=="Escape"||event.defaultPrevented||(event.target instanceof HTMLElement&&event.target.closest("dialog[open]"))) return;
          event.stopPropagation();
          setTooltip(null);
          setWideCompact(true);
          desktop.current?.focus();
        }}>
        <ProjectContextControl invitationCount={invitationCount} projects={projects} selected={selected} pathname={pathname} resumeSlug={resumeSlug} resumeHref={resumeHref} variant="rail" compact={wideCompact}/>
        <ExpandCollapse name="sidebar" side="start" placement="edge" offset controls={`${menusId}-wide`} buttonRef={desktop} expanded={!wideCompact} onToggle={()=>{setTooltip(null);setWideCompact(value=>!value);}}/>
        {renderDesktopLinks()}
        {wideCompact && tooltip && createPortal(
          <span data-project-rail-tooltip aria-hidden="true" className="pointer-events-none fixed z-50 max-w-52 -translate-y-1/2 whitespace-normal rounded-lg bg-inverted px-2 py-1 text-xs font-medium text-fg-inverted shadow-lg"
            style={{top:tooltip.top,left:tooltip.left,right:tooltip.right}}>{tooltip.label}</span>,
          document.body,
        )}
      </div>
    </div>}
    {confirmationDialog}
  </>;
}
