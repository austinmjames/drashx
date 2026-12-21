"use client";

import { usePathname } from "next/navigation";
import { BookOpen, FolderOpen, LibraryBig, LogIn, Menu, PanelLeft, Settings2, UserRound, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { GuardedWorkspaceLink } from "./guarded-workspace-link";


type Account = { signedIn: boolean; ownerPublicHref: string | null };

function projectSlug(pathname: string) {
  const match = /^\/projects\/([^/]+)(?:\/|$)/.exec(pathname);
  if (!match || match[1] === "new") return null;
  try { return decodeURIComponent(match[1]); } catch { return null; }
}

// The project layout independently authorizes membership and owns its
// project-specific rail. Never infer project access from pathname alone.
export function showGlobalNavigation(pathname: string, projectSlugs: readonly string[]) {
  const slug = projectSlug(pathname);
  return pathname !== "/" && !(slug && projectSlugs.includes(slug));
}

const tile = "inline-flex min-h-14 min-w-11 w-full flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-medium leading-tight text-fg-primary hover:bg-md-surface-high aria-[current=page]:bg-md-secondary-container focus-visible:outline-2 focus-visible:outline-focus-ring";

export function GlobalNavigationPlaceholder() {
  const pathname = usePathname() ?? "/";
  // Do not show a second rail while a project-specific route authorizes.
  if (pathname === "/") return null;
  return <div data-global-navigation aria-hidden="true" className="hidden w-[5.25rem] shrink-0 self-stretch border-e border-border-subtle bg-md-surface-container xl:block" />;
}

// A streamed layout may hydrate after a client-side navigation. Render its
// original server snapshot first, then follow the live router pathname.
const subscribeHydration = () => () => {};
const clientHydrated = () => true;
const serverHydrated = () => false;

export function GlobalNavigationClient({ account, projectSlugs, initialPath }: { account: Account; projectSlugs: readonly string[]; initialPath: string }) {
  const routerPath = usePathname();
  const hydrated = useSyncExternalStore(subscribeHydration, clientHydrated, serverHydrated);
  const pathname = hydrated ? routerPath ?? initialPath : initialPath;
  const menu = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const [compact, setCompact] = useState(false);
  useEffect(()=>{ if(menu.current) menu.current.open=false; },[pathname]);
  if (!showGlobalNavigation(pathname, projectSlugs)) return null;

  const destinations = [
    { label: "Read", href: account.signedIn ? "/" : "/read", icon: BookOpen, current: pathname.startsWith("/read") },
    { label: "Research", href: "/browse", icon: LibraryBig, current: pathname.startsWith("/browse") },
    ...(account.signedIn ? [{ label: "Projects", href: "/projects", icon: FolderOpen, current: pathname.startsWith("/projects") }] : []),
    ...(account.signedIn ? [{label:"Profile",href:"/profile/view",icon:UserRound,current:pathname.startsWith("/profile")||pathname===account.ownerPublicHref}] : []),
    { label: "Settings", href: "/settings", icon: Settings2, current: pathname.startsWith("/settings") },
  ];

  function close() {
    if(menu.current) menu.current.open = false;
  }
  function escape(e: KeyboardEvent<HTMLDetailsElement>) {
    if(e.key !== "Escape" || !e.currentTarget.open) return;
    e.stopPropagation(); close(); trigger.current?.focus();
  }

  function links(mobile: boolean) {
    const iconsOnly = !mobile && compact;
    return <nav aria-label="Workspace navigation" className={mobile ? "rounded-2xl border border-border-subtle bg-md-surface-container p-1.5 shadow-lg" : "border-t border-border-subtle p-1.5"}>
      <ul className={mobile ? "grid min-w-0 grid-cols-4 gap-1" : "grid min-w-0 gap-1"}>
        {destinations.map(({label,href,icon:Icon,current})=><li key={label} className="min-w-0">
          <GuardedWorkspaceLink href={href} prefetch={false} onNavigate={close} aria-current={current?"page":undefined} title={iconsOnly?label:undefined} className={tile}>
            <Icon className="size-5 shrink-0" aria-hidden="true"/><span className={iconsOnly?"sr-only":"dx-nav-label"}>{label}</span>
          </GuardedWorkspaceLink>
        </li>)}
        {!account.signedIn&&<li className="min-w-0"><GuardedWorkspaceLink href="/login" prefetch={false} onNavigate={close} aria-current={pathname==="/login"?"page":undefined} title={iconsOnly?"Log in":undefined} className={tile}>
          <LogIn className="size-5 shrink-0" aria-hidden="true"/><span className={iconsOnly?"sr-only":"dx-nav-label"}>Log in</span>
        </GuardedWorkspaceLink></li>}
      </ul>
    </nav>;
  }

  return <>
    <details ref={menu} data-global-navigation data-global-nav-mobile
      className="group fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-20 pointer-events-none flex flex-col items-start xl:hidden"
      onKeyDown={escape}>
      <summary ref={trigger} aria-label="Workspace navigation" title="Workspace navigation" className="pointer-events-auto flex size-11 cursor-pointer list-none items-center justify-center rounded-full border border-border-subtle bg-md-surface-container text-fg-primary shadow-md focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">
        <Menu aria-hidden="true" className="size-5 group-open:hidden"/><X aria-hidden="true" className="hidden size-5 group-open:block"/>
      </summary>
      <div className="pointer-events-auto absolute inset-x-0 bottom-full mb-2 max-w-sm">{links(true)}</div>
    </details>
    <aside data-global-navigation className="hidden shrink-0 self-stretch border-e border-border-subtle bg-md-surface-container xl:block">
      <div className={`sticky top-[var(--site-header-height,5rem)] ${compact?"w-14":"w-[5.25rem]"}`}>
        <button type="button" aria-label="Compact workspace sidebar" aria-pressed={compact} title={compact?"Expand workspace sidebar":"Collapse workspace sidebar"} onClick={()=>setCompact(v=>!v)} className="flex min-h-11 w-full items-center justify-center focus-visible:outline-2 focus-visible:outline-focus-ring"><PanelLeft aria-hidden="true" className="size-5"/></button>
        {links(false)}
      </div>
    </aside>
  </>;
}
