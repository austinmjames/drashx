"use client";

import type { ComponentProps } from "react";
import { GuardedWorkspaceLink } from "./guarded-workspace-link";

/** Route selections use the same persistent acknowledgement as workspace menus.
 * The committed aria-current state stays untouched while navigation is pending. */
export function PendingRouteLink({ className = "", ...props }: ComponentProps<typeof GuardedWorkspaceLink>) {
  return <GuardedWorkspaceLink {...props} className={`route-pending-link ${className}`} />;
}
