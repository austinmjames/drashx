"use client";

import Link from "next/link";
import type { ComponentProps } from "react";

export function confirmWorkspaceNavigation() {
  return !document.querySelector("[data-dx-authoring-editor]") ||
    window.confirm("Leave this editor? Unsaved changes may not be kept.");
}

export function GuardedWorkspaceLink({onNavigate, ...props}:ComponentProps<typeof Link>) {
  return <Link {...props} onNavigate={event => {
    if (!confirmWorkspaceNavigation()) { event.preventDefault(); return; }
    onNavigate?.(event);
  }} />;
}
