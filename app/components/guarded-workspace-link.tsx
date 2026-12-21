"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { showActionToast } from "./action-toast";

export function confirmWorkspaceNavigation() {
  const active=Array.from(document.querySelectorAll<HTMLElement>("[data-dx-authoring-editor]")).filter(form=>form.getClientRects().length&&!form.closest("[hidden]"));
  if(active.some(form=>form.getAttribute("aria-busy")==="true")){
    showActionToast("Wait for your current save to finish.","error");return false;
  }
  // Only editors that explicitly track their clean baseline may skip a draft warning.
  // Older editor forms remain conservative, and a pending save always blocks navigation.
  return !active.some(form=>form.dataset.dxAuthoringDirty!=="false")||window.confirm("Leave this editor? Unsaved changes may not be kept.");
}

export function GuardedWorkspaceLink({onNavigate, ...props}:ComponentProps<typeof Link>) {
  return <Link {...props} onNavigate={event => {
    if (!confirmWorkspaceNavigation()) { event.preventDefault(); return; }
    onNavigate?.(event);
  }} />;
}
