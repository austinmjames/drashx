"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useRef, type ComponentProps, type ReactNode } from "react";
import { useActionConfirmation } from "./action-confirmation";
import { showActionToast } from "./action-toast";

type WorkspaceState = "clean" | "dirty" | "pending";

function workspaceState(scope: ParentNode = document): WorkspaceState {
  const active=Array.from(scope.querySelectorAll<HTMLElement>("[data-dx-authoring-editor]")).filter(form=>form.getClientRects().length&&!form.closest("[hidden]"));
  if(active.some(form=>form.getAttribute("aria-busy")==="true")) return "pending";
  // Older editor forms remain conservative unless they track their baseline.
  return active.some(form=>form.dataset.dxAuthoringDirty!=="false") ? "dirty" : "clean";
}

function savePending() {
  showActionToast("Wait for your current save to finish.","error");
  return false;
}

type ConfirmNavigation = (scope?: ParentNode, trigger?: HTMLElement | null) => Promise<boolean>;
const WorkspaceConfirmation = createContext<ConfirmNavigation>(async () => false);

/** A single intent for the workspace, rendered outside any existing menu or sheet.
 * Keep the originating menu/editor intact until the user makes a decision. */
export function WorkspaceConfirmationProvider({children}: {children:ReactNode}) {
  const {confirm,confirmationDialog}=useActionConfirmation();
  async function confirmWorkspaceNavigation(scope:ParentNode=document, trigger?:HTMLElement|null) {
    const state=workspaceState(scope);
    if(state==="pending") return savePending();
    if(state==="clean") return true;
    const origin=location.href;
    const accepted=await confirm({
      title:"Leave this editor?",
      description:"Unsaved changes may not be kept.",
      action:"Leave editor",
      destructive:true,
    },trigger);
    if(!accepted||location.href!==origin) return false;
    return workspaceState(scope)==="pending" ? savePending() : true;
  }
  return <WorkspaceConfirmation.Provider value={confirmWorkspaceNavigation}>{children}{confirmationDialog}</WorkspaceConfirmation.Provider>;
}

export function useWorkspaceNavigation() {
  return useContext(WorkspaceConfirmation);
}

export function GuardedWorkspaceLink({onNavigate,onClick,replace,scroll,...props}:ComponentProps<typeof Link>) {
  const router=useRouter();
  const confirm=useWorkspaceNavigation();
  const link=useRef<HTMLAnchorElement|null>(null);
  return <Link {...props} replace={replace} scroll={scroll} onClick={event=>{
    link.current=event.currentTarget;
    onClick?.(event);
  }} onNavigate={event => {
    // Keep normal Next navigation (including its history/scroll behavior) for clean editors.
    if(workspaceState()==="clean"){onNavigate?.(event);return;}
    const anchor=link.current;
    const href=anchor?.href;
    event.preventDefault();
    if(!href||!anchor)return;
    // Capture the exact intended destination before waiting for the dialog.
    const url=new URL(href);
    if(url.origin!==location.origin)return;
    void confirm(document,anchor).then(accepted=>{
      if(!accepted||!anchor.isConnected)return;
      let blocked=false;
      onNavigate?.({preventDefault:()=>{blocked=true;}});
      if(!blocked)router[replace?"replace":"push"](url.pathname+url.search+url.hash,{scroll});
    });
  }} />;
}
