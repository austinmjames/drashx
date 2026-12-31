"use client";

import type { ComponentProps } from "react";
import { GuardedWorkspaceLink } from "./guarded-workspace-link";

/** Same-page route choices acknowledge the press at once; when the answer is slow, the part they change is drawn as
 * a skeleton (`route-skeleton.tsx`). The committed aria-current stays authoritative. */
export function PendingRouteLink({ className = "", ...props }: ComponentProps<typeof GuardedWorkspaceLink>) {
  return <GuardedWorkspaceLink {...props} inlineFeedback className={`route-pending-link relative ${className}`} />;
}
