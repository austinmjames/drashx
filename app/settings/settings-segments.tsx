"use client";

import { CircleHelp, LogOut, Scale, Settings2 } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { clearCommentaryDraftsOnSignOut } from "@/lib/commentary-draft";
import { confirmWorkspaceNavigation } from "@/app/components/guarded-workspace-link";

const sections = [
  { id: "account", label: "Account", icon: Settings2 },
  { id: "help", label: "Help", icon: CircleHelp },
  { id: "legal", label: "Legal", icon: Scale },
] as const;
export type SettingsSectionId = (typeof sections)[number]["id"];

export function SettingsSegments({ initial, signedIn, account, help, legal }: {
  initial: SettingsSectionId; signedIn: boolean; account: ReactNode; help: ReactNode; legal: ReactNode;
}) {
  const [active,setActive] = useState(initial);
  const id=useId();
  const controls=useRef<Array<HTMLButtonElement|null>>([]);
  const panels={account,help,legal};
  // Keep panels mounted so switching sections never discards an unfinished form.
  return <div className="grid min-w-0 gap-4">
    <div role="tablist" aria-label="Settings sections" className="grid grid-cols-3 gap-1 rounded-xl border border-border-subtle bg-md-surface-container p-1">
      {sections.map(({id:section,label,icon:Icon},index)=><button key={section} type="button" role="tab" id={`${id}-${section}-tab`}
        ref={node=>{controls.current[index]=node;}} aria-selected={active===section} aria-controls={`${id}-${section}-panel`}
        tabIndex={active===section?0:-1} className="flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg px-1 text-xs font-medium text-fg-secondary aria-selected:bg-md-secondary-container aria-selected:text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring sm:text-sm"
        onClick={()=>setActive(section)} onKeyDown={event=>{
          const rtl=getComputedStyle(event.currentTarget).direction==="rtl";
          const delta=event.key==="ArrowRight"?(rtl?-1:1):event.key==="ArrowLeft"?(rtl?1:-1):0;
          const target=event.key==="Home"?0:event.key==="End"?sections.length-1:delta?(index+delta+sections.length)%sections.length:-1;
          if(target<0)return;
          event.preventDefault();setActive(sections[target].id);controls.current[target]?.focus();
        }}><Icon aria-hidden="true" className="size-4 shrink-0"/><span>{label}</span></button>)}
    </div>
    {sections.map(({id:section})=><section key={section} role="tabpanel" id={`${id}-${section}-panel`} aria-labelledby={`${id}-${section}-tab`}
      hidden={active!==section} className="min-w-0 rounded-2xl bg-md-surface-container p-3 sm:p-4">
      <div id={section} className="scroll-mt-24">{panels[section]}</div>
    </section>)}
    {signedIn&&<form action="/auth/sign-out" method="post" className="border-t border-border-subtle pt-3" onSubmit={event=>{
      if(!confirmWorkspaceNavigation()){event.preventDefault();return;}
      clearCommentaryDraftsOnSignOut();
    }}><button type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><LogOut className="size-4" aria-hidden="true"/>Log out</button></form>}
  </div>;
}
