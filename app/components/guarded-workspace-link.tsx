"use client";

import Link from "next/link";
import { useRouteFeedback } from "./route-feedback";
import { createContext, useContext, useRef, type ComponentProps, type ReactNode } from "react";
import { useActionConfirmation } from "./action-confirmation";
import { showActionToast } from "./action-toast";

type WorkspaceState = "clean" | "dirty" | "pending";

function workspaceState(scope: ParentNode = document): WorkspaceState {
  const active=Array.from(scope.querySelectorAll<HTMLElement>("[data-dx-authoring-editor]")).filter(form=>{
    // Behind another tab, or the map, of a panel that is still open: its draft is as unsaved as before.
    let shown:HTMLElement|null=form;
    for(let hidden=form.closest<HTMLElement>("[hidden]");hidden;hidden=shown?.closest<HTMLElement>("[hidden]")??null){
      if(!hidden.hasAttribute("data-dx-kept-editors"))return false;
      shown=hidden.parentElement;
    }
    return !!shown?.getClientRects().length;
  });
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

export function GuardedWorkspaceLink({onNavigate,onClick,replace,scroll,inlineFeedback=false,...props}:ComponentProps<typeof Link>&{inlineFeedback?:boolean}) {
  const {navigate,target}=useRouteFeedback();
  const confirm=useWorkspaceNavigation();
  const link=useRef<HTMLAnchorElement|null>(null);
  const busy=typeof props.href==="string"&&target===props.href;
  return <Link {...props} aria-busy={busy||props["aria-busy"]} aria-disabled={busy||props["aria-disabled"]} replace={replace} scroll={scroll} onClick={event=>{
    link.current=event.currentTarget;
    onClick?.(event);
  }} onNavigate={event => {
    if(busy){event.preventDefault();return;}
    const anchor=link.current;
    const href=anchor?.href;
    if(!href||!anchor)return;
    const url=new URL(href);
    if(url.origin!==location.origin)return;
    // Same-document anchors keep Next's ordinary behavior; no route busy state.
    if(workspaceState()==="clean"&&url.pathname===location.pathname&&url.search===location.search){onNavigate?.(event);return;}
    event.preventDefault();
    const proceed=()=>{
      if(!anchor.isConnected)return;
      let blocked=false;
      onNavigate?.({preventDefault:()=>{blocked=true;}});
      if(!blocked)navigate(url.pathname+url.search+url.hash,{replace,scroll,inlineFeedback,trigger:anchor});
    };
    // A clean editor navigates immediately and retains native Link prefetch/modifier behavior.
    if(workspaceState()==="clean"){proceed();return;}
    void confirm(document,anchor).then(accepted=>{if(accepted)proceed();});
  }} />;
}
