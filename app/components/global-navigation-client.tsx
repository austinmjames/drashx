"use client";

import {semanticIcons} from "@/app/components/semantic-icons";
import { usePathname } from "next/navigation";
import { LogIn } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { CustomizeSidebar, pinnedResourceIcons, usePinnedResources } from "./pinned-resources";
import { atResource } from "@/lib/pinned-resources";
import { GuardedWorkspaceLink } from "./guarded-workspace-link";
import { ExpandCollapse } from "./expand-collapse";
import { isResourcesPath, RESOURCES_HREF, isMarketingPath } from "@/lib/project-navigation";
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
  return !isMarketingPath(pathname) && !(slug && projectSlugs.includes(slug));
}

const tileBase = "inline-flex min-w-11 w-full items-center rounded-xl font-medium leading-tight text-fg-secondary hover:bg-md-surface-high aria-[current=page]:bg-md-surface-high aria-[current=page]:text-fg-primary aria-[current=page]:ring-1 aria-[current=page]:ring-border-subtle focus-visible:outline-2 focus-visible:outline-focus-ring";

export function GlobalNavigationPlaceholder() {
  const pathname = usePathname() ?? "/";
  // Do not show a second rail while a project-specific route authorizes.
  if (isMarketingPath(pathname)) return null;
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
  const pins = usePinnedResources().map(({ id, label, href }) => ({ label, href, icon: pinnedResourceIcons[id], current: atResource(href, pathname) }));
  if (!showGlobalNavigation(pathname, projectSlugs)) return <GuestMobileWorkspaceNavigation pathname={pathname}/>;

  const destinations = [
    { label: "Read", href: account.signedIn ? "/" : "/read", icon: semanticIcons.books, current: pathname.startsWith("/read") },
    { label: "Resources", href: RESOURCES_HREF, icon: semanticIcons.resources, current: isResourcesPath(pathname) && !pins.some(pin => pin.current) },
    ...(account.signedIn ? [{ label: "Projects", href: "/projects", icon: semanticIcons.project, current: pathname.startsWith("/projects") }] : []),
  ];
  const own = [
    ...(account.signedIn ? [{label:"Profile",href:"/profile/view",icon:semanticIcons.profile,current:pathname.startsWith("/profile")||pathname===account.ownerPublicHref}] : []),
    { label: "Settings", href: "/settings", icon: semanticIcons.settings, current: pathname.startsWith("/settings") },
  ];

  const tile=tileBase+(compact?" min-h-14 flex-col justify-center gap-0.5 px-1 py-1.5 text-[11px]":" min-h-11 justify-start gap-3 px-3 py-2 text-sm");
  const link=({label,href,icon:Icon,current}:(typeof destinations)[number])=><GuardedWorkspaceLink href={href} prefetch={false} aria-current={current?"page":undefined} title={compact?label:undefined} className={tile}>
    <Icon className="size-5 shrink-0" aria-hidden="true"/><span className={compact?"sr-only":"dx-nav-label"}>{label}</span>
  </GuardedWorkspaceLink>;
  return <>
    <GuestMobileWorkspaceNavigation pathname={pathname}/>
    {/* Same frame as the project rail: fixed to the window, with Profile and Settings at the very bottom. */}
    <div data-global-navigation className={`hidden shrink-0 self-stretch xl:block ${compact?"w-14":"w-52"}`}>
      <aside className={`fixed bottom-0 start-0 top-[var(--site-header-height,5rem)] z-20 flex flex-col border-e border-border-subtle bg-md-surface-container ${compact?"w-14":"w-52"}`}>
        <ExpandCollapse name="sidebar" side="start" placement="edge" controls="workspace-rail" expanded={!compact} onToggle={()=>setCompact(v=>!v)}/>
        <nav id="workspace-rail" aria-label="Workspace navigation" className="flex min-h-0 flex-1 flex-col border-t border-border-subtle p-1.5">
          <ul className={`dx-scroll grid min-h-0 min-w-0 flex-1 content-start gap-1 overflow-y-auto ${compact?"[scrollbar-gutter:auto]! [scrollbar-width:none]!":""}`}>
            {destinations.map(item=><li key={item.label} className="min-w-0">{link(item)}</li>)}
            {pins.map(item=><li key={item.label} className="min-w-0">{link(item)}</li>)}
            {!account.signedIn&&<li className="min-w-0">{link({label:"Log in",href:"/login",icon:LogIn,current:pathname==="/login"})}</li>}
          </ul>
          <div className="mt-auto shrink-0 py-1"><CustomizeSidebar compact={compact} className={tile} labelClassName={compact?"sr-only":"dx-nav-label"}/></div>
          <ul className="grid shrink-0 gap-1 border-t border-border-subtle pt-1">{own.map(item=><li key={item.label} className="min-w-0">{link(item)}</li>)}</ul>
        </nav>
      </aside>
    </div>
  </>;
}
