"use client";

import { ChevronRight, CircleHelp, KeyRound, LogOut, Scale, UserRound } from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { clearCommentaryDraftsOnSignOut } from "@/lib/commentary-draft";
import { useWorkspaceNavigation } from "@/app/components/guarded-workspace-link";

const sections = [
  { id: "account", label: "Account", heading:"Your account", icon: UserRound },
  { id: "security", label: "Security", heading:"Security and password", icon: KeyRound },
  { id: "help", label: "Help", heading:"Help", icon: CircleHelp },
  { id: "legal", label: "Legal", heading:"Legal and privacy", icon: Scale },
] as const;
export type SettingsSectionId = (typeof sections)[number]["id"];
const desktopQuery="(min-width:1024px)";
function subscribeDesktop(listener:()=>void){const media=matchMedia(desktopQuery);media.addEventListener("change",listener);return()=>media.removeEventListener("change",listener);}

export function SettingsSegments({ initial, signedIn, account, security, help, legal }: {
  initial: SettingsSectionId; signedIn: boolean; account: ReactNode; security:ReactNode; help: ReactNode; legal: ReactNode;
}) {
  const confirmWorkspaceNavigation=useWorkspaceNavigation();
  const [active,setActive] = useState(initial);
  const [previousInitial,setPreviousInitial]=useState(initial);
  if(initial!==previousInitial){setPreviousInitial(initial);setActive(initial);}
  const desktop=useSyncExternalStore(subscribeDesktop,()=>matchMedia(desktopQuery).matches,()=>false);
  const id=useId();
  const controls=useRef<Array<HTMLButtonElement|null>>([]);
  const panels={account,security,help,legal};
  useEffect(()=>{
    // Older settings links may still point to the password anchor.
    const sync=()=>{if(location.hash==="#password")queueMicrotask(()=>setActive("security"));};
    sync();window.addEventListener("hashchange",sync);return()=>window.removeEventListener("hashchange",sync);
  },[]);
  // Keep every panel mounted so changing categories never discards unsaved inputs.
  return <div className="grid min-w-0 gap-3 lg:grid-cols-[minmax(12rem,15rem)_minmax(0,1fr)] lg:items-start lg:gap-x-5">
    <div role="tablist" aria-label="Settings sections" aria-orientation={desktop?"vertical":"horizontal"} className="grid min-w-0 grid-cols-4 gap-1 rounded-xl border border-border-subtle bg-md-surface-container p-1 lg:col-start-1 lg:row-start-1 lg:grid-cols-1 lg:p-2">
      {sections.map(({id:section,label,icon:Icon},index)=><button key={section} type="button" role="tab" id={`${id}-${section}-tab`}
        ref={node=>{controls.current[index]=node;}} aria-selected={active===section} aria-controls={`${id}-${section}-panel`}
        tabIndex={active===section?0:-1} className="flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-[11px] font-medium text-fg-secondary aria-selected:bg-md-secondary-container aria-selected:text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring sm:flex-row sm:text-sm lg:justify-start lg:gap-3 lg:px-3 lg:py-2"
        onClick={()=>setActive(section)} onKeyDown={event=>{
          const rtl=getComputedStyle(event.currentTarget).direction==="rtl";
          const delta=event.key==="ArrowDown"?1:event.key==="ArrowUp"?-1:event.key==="ArrowRight"?(rtl?-1:1):event.key==="ArrowLeft"?(rtl?1:-1):0;
          const target=event.key==="Home"?0:event.key==="End"?sections.length-1:delta?(index+delta+sections.length)%sections.length:-1;
          if(target<0)return;
          event.preventDefault();setActive(sections[target].id);controls.current[target]?.focus();
        }}><Icon aria-hidden="true" className="size-4 shrink-0"/><span className="min-w-0 lg:flex-1 lg:text-start">{label}</span><ChevronRight aria-hidden="true" className="hidden size-4 shrink-0 lg:block rtl:rotate-180"/></button>)}
    </div>
    <div className="min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-2">
      {sections.map(({id:section,heading})=><section key={section} role="tabpanel" id={`${id}-${section}-panel`} aria-labelledby={`${id}-${section}-tab`}
        hidden={active!==section} className="min-w-0 rounded-2xl border border-border-subtle bg-md-surface-container p-3 sm:p-5">
        <h2 className="mb-3 text-base font-semibold">{heading}</h2>
        <div id={section} className="scroll-mt-24">{panels[section]}</div>
      </section>)}
    </div>
    {signedIn&&<form action="/auth/sign-out" method="post" className="border-t border-border-subtle pt-3 lg:col-start-1 lg:row-start-2" onSubmit={async event=>{
      event.preventDefault();const form=event.currentTarget;
      if(!await confirmWorkspaceNavigation())return;
      clearCommentaryDraftsOnSignOut();form.submit();
    }}><button type="submit" className="inline-flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-sm font-medium text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><LogOut className="size-4" aria-hidden="true"/>Log out</button></form>}
  </div>;
}
