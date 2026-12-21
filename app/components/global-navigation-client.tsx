"use client";

import { usePathname } from "next/navigation";
import { BookOpen, FolderOpen, LibraryBig, LogIn, PanelLeft, Settings2, UserRound } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { GuardedWorkspaceLink } from "./guarded-workspace-link";
import { GuestMobileWorkspaceNavigation } from "./mobile-workspace-navigation";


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
  const [compact, setCompact] = useState(false);
  if (!showGlobalNavigation(pathname, projectSlugs)) return <GuestMobileWorkspaceNavigation pathname={pathname}/>;

  const destinations = [
    { label: "Read", href: account.signedIn ? "/" : "/read", icon: BookOpen, current: pathname.startsWith("/read") },
    { label: "Research", href: "/browse", icon: LibraryBig, current: pathname.startsWith("/browse") },
    ...(account.signedIn ? [{ label: "Projects", href: "/projects", icon: FolderOpen, current: pathname.startsWith("/projects") }] : []),
    ...(account.signedIn ? [{label:"Profile",href:"/profile/view",icon:UserRound,current:pathname.startsWith("/profile")||pathname===account.ownerPublicHref}] : []),
    { label: "Settings", href: "/settings", icon: Settings2, current: pathname.startsWith("/settings") },
  ];

  function links(mobile: boolean) {
    const iconsOnly = !mobile && compact;
    return <nav aria-label="Workspace navigation" className={mobile ? "rounded-2xl border border-border-subtle bg-md-surface-container p-1.5 shadow-lg" : "border-t border-border-subtle p-1.5"}>
      <ul className={mobile ? "grid min-w-0 grid-cols-4 gap-1" : "grid min-w-0 gap-1"}>
        {destinations.map(({label,href,icon:Icon,current})=><li key={label} className="min-w-0">
          <GuardedWorkspaceLink href={href} prefetch={false} aria-current={current?"page":undefined} title={iconsOnly?label:undefined} className={tile}>
            <Icon className="size-5 shrink-0" aria-hidden="true"/><span className={iconsOnly?"sr-only":"dx-nav-label"}>{label}</span>
          </GuardedWorkspaceLink>
        </li>)}
        {!account.signedIn&&<li className="min-w-0"><GuardedWorkspaceLink href="/login" prefetch={false} aria-current={pathname==="/login"?"page":undefined} title={iconsOnly?"Log in":undefined} className={tile}>
          <LogIn className="size-5 shrink-0" aria-hidden="true"/><span className={iconsOnly?"sr-only":"dx-nav-label"}>Log in</span>
        </GuardedWorkspaceLink></li>}
      </ul>
    </nav>;
  }

  return <>
    <GuestMobileWorkspaceNavigation pathname={pathname}/>
    <aside data-global-navigation className="hidden shrink-0 self-stretch border-e border-border-subtle bg-md-surface-container xl:block">
      <div className={`sticky top-[var(--site-header-height,5rem)] ${compact?"w-14":"w-[5.25rem]"}`}>
        <button type="button" aria-label="Compact workspace sidebar" aria-pressed={compact} title={compact?"Expand workspace sidebar":"Collapse workspace sidebar"} onClick={()=>setCompact(v=>!v)} className="flex min-h-11 w-full items-center justify-center focus-visible:outline-2 focus-visible:outline-focus-ring"><PanelLeft aria-hidden="true" className="size-5"/></button>
        {links(false)}
      </div>
    </aside>
  </>;
}
