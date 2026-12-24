"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
const subscribe = () => () => {};
const hydrated = () => true;
const server = () => false;

/** The initial path is supplied by middleware, before the asynchronously
 * streamed workspace rail mounts. Avoid flashing retired top-nav controls. */
export function SiteHeaderFrame({children,initialPath}: {children:ReactNode;initialPath:string}) {
  const live=usePathname();
  const ready=useSyncExternalStore(subscribe,hydrated,server);
  const path=ready ? live ?? initialPath : initialPath;
  return <header data-workspace-route={path!=="/"?"true":undefined} className="sticky top-0 z-30 bg-md-surface-container pt-[env(safe-area-inset-top)] md:pt-0">{children}</header>;
}
