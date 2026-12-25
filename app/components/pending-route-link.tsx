"use client";

import type { ComponentProps } from "react";
import { LoaderCircle } from "lucide-react";
import { GuardedWorkspaceLink } from "./guarded-workspace-link";
import { useRouteFeedback } from "./route-feedback";

/** Same-page route choices acknowledge immediately, then show a small local
 * cue only when delayed. The committed aria-current stays authoritative. */
export function PendingRouteLink({ className = "", children, ...props }: ComponentProps<typeof GuardedWorkspaceLink>) {
  const {target,inline,delayed}=useRouteFeedback();
  const busy=typeof props.href==="string"&&target===props.href&&inline;
  return <><GuardedWorkspaceLink {...props} inlineFeedback className={`route-pending-link relative ${className}`}>
    {children}
    {busy&&delayed&&<span data-dx-inline-route-feedback aria-hidden="true" className="pointer-events-none absolute end-1 top-0.5 grid size-4 place-items-center rounded-full bg-md-dialog text-fg-primary"><LoaderCircle aria-hidden="true" className="size-3 motion-safe:animate-spin"/></span>}
  </GuardedWorkspaceLink><span role="status" aria-atomic="true" className="sr-only">{busy&&delayed?"Updating view…":""}</span></>;
}
