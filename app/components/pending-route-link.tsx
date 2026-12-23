"use client";

import Link, { useLinkStatus } from "next/link";
import type { ComponentProps } from "react";

function RouteFeedback() {
  const { pending } = useLinkStatus();
  return <>
    <span aria-hidden="true" data-route-pending={pending ? "true" : undefined} className="route-pending-indicator" />
    <span role="status" aria-live="polite" className="sr-only">{pending ? "Loading selection…" : ""}</span>
  </>;
}

/** Keeps the committed selection truthful while immediately acknowledging a requested route. */
export function PendingRouteLink({ children, className = "", ...props }: ComponentProps<typeof Link>) {
  return <Link {...props} className={`route-pending-link ${className}`}>
    {children}<RouteFeedback />
  </Link>;
}
