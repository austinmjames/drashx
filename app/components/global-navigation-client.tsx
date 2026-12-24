"use client";

import {semanticIcons} from "@/app/components/semantic-icons";
import { usePathname } from "next/navigation";
import { LogIn } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { GuardedWorkspaceLink } from "./guarded-workspace-link";
import { SidebarEdgeToggle } from "./sidebar-edge-toggle";
import { isLibraryPath } from "@/lib/project-navigation";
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

const tileBase = "inline-flex min-w-11 w-full items-center rounded-xl font-medium leading-tight text-fg-secondary hover:bg-md-surface-high aria-[current=page]:bg-md-surface-high aria-[current=page]:text-fg-primary aria-[current=page]:ring-1 aria-[current=page]:ring-border-subtle focus-visible:outline-2 focus-visible:outline-focus-ring";

export function GlobalNavigationPlaceholder() {
  const pathname = usePathname() ?? "/";
  // Do not show a second rail while a project-specific route authorizes.
  if (pathname === "/") return null;
  return <div data-global-navigation aria-hidden="true" className="hidden w-14 shrink-0 self-stretch border-e border-border-subtle bg-md-surface-container xl:block" />;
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
  const [compact, setCompact] = useState(true);
  if (!showGlobalNavigation(pathname, projectSlugs)) return <GuestMobileWorkspaceNavigation pathname={pathname}/>;

  const destinations = [
    { label: "Read", href: account.signedIn ? "/" : "/read", icon: semanticIcons.books, current: pathname.startsWith("/read") },
    { label: "Library", href: "/library", icon: semanticIcons.library, current: isLibraryPath(pathname) },
    ...(account.signedIn ? [{ label: "Projects", href: "/projects", icon: semanticIcons.project, current: pathname.startsWith("/projects") }] : []),
    ...(account.signedIn ? [{label:"Profile",href:"/profile/view",icon:semanticIcons.profile,current:pathname.startsWith("/profile")||pathname===account.ownerPublicHref}] : []),
    { label: "Settings", href: "/settings", icon: semanticIcons.settings, current: pathname.startsWith("/settings") },
  ];

  function links(mobile: boolean) {
    const iconsOnly = !mobile && compact;
    const tile=tileBase+(iconsOnly||mobile?" min-h-14 flex-col justify-center gap-0.5 px-1 py-1.5 text-[11px]":" min-h-11 justify-start gap-3 px-3 py-2 text-sm");
    return <nav aria-label="Workspace navigation" className={mobile ? "rounded-2xl border border-border-subtle bg-md-surface-container p-1.5 shadow-lg" : "border-t border-border-subtle p-1.5"}>
      <ul className={mobile ? "grid min-w-0 grid-cols-4 gap-1" : "grid min-w-0 gap-1"}>
        {destinations.map(({label,href,icon:Icon,current})=><li key={label} className="min-w-0">
          <GuardedWorkspaceLink href={href} prefetch={false} aria-current={current?"page":undefined} title={iconsOnly?label:undefined} className={tile}>
            <Icon strokeWidth={1.75} className="size-5 shrink-0" aria-hidden="true"/><span className={iconsOnly?"sr-only":"dx-nav-label"}>{label}</span>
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
    <aside data-global-navigation className={`hidden shrink-0 self-stretch border-e border-border-subtle bg-md-surface-container xl:block ${compact?"w-14":"w-52"}`}>
      <div className="sticky top-[var(--site-header-height,5rem)] w-full">
        <SidebarEdgeToggle collapsed={compact} onToggle={()=>setCompact(v=>!v)} guest/>
        {links(false)}
      </div>
    </aside>
  </>;
}
