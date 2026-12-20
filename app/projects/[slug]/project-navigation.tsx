"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronDown, PanelLeft, PanelTop } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { confirmWorkspaceNavigation } from "@/app/components/guarded-workspace-link";
import { projectNavigationGroups } from "@/lib/project-navigation";

const target = "flex min-h-11 min-w-0 items-center rounded-xl px-3 py-2 text-sm text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring";

export function ProjectNavigation({ slug, title, mayWrite, mayManage, canPublish, children }: {
  slug:string; title:string; mayWrite:boolean; mayManage:boolean; canPublish:boolean; children:ReactNode;
}) {
  const pathname = usePathname();
  const query = useSearchParams();
  const menu = useRef<HTMLDetailsElement>(null);
  const compact = useRef<HTMLElement>(null);
  const desktop = useRef<HTMLElement>(null);
  const groups = projectNavigationGroups({slug,pathname,articlesOpen:query.has("intro"),verse:query.get("v"),mayWrite,mayManage,canPublish});
  function renderLinks(isCompact:boolean) {
    return <nav aria-label="In this project"
      className="dx-scroll max-h-[min(65dvh,34rem)] space-y-2 overflow-y-auto overscroll-contain px-2 pb-3 xl:max-h-[calc(100dvh-var(--site-header-height,5rem)-3rem)]">
      {groups.map(group => <section key={group.label} aria-label={group.label} className="border-t border-border-subtle pt-2">
        <h2 className="px-3 py-1 text-xs font-medium text-fg-secondary">{group.label}</h2>
        <ul>{group.destinations.map(destination => <li key={destination.id}>
          {destination.href ? <Link href={destination.href} prefetch={false}
            aria-current={destination.current ? "page" : undefined}
            className={target + " hover:bg-md-surface-high aria-[current=page]:bg-md-secondary-container"}
            onNavigate={event => {
              if (!confirmWorkspaceNavigation()) {
                event.preventDefault(); return;
              }
              if (isCompact && menu.current) menu.current.open = false;
            }}>{destination.label}</Link>
            : <button type="button" disabled className={target + " w-full justify-between gap-2 text-start disabled:cursor-not-allowed disabled:text-fg-secondary"}>
                <span>{destination.label}</span><span className="shrink-0 text-xs">Coming soon</span>
              </button>}
        </li>)}</ul>
      </section>)}
    </nav>;
  }
  return <div className="dx-project-layout w-full min-w-0 flex-1 xl:flex">
    <details ref={menu} data-project-navigation="compact"
      className="group shrink-0 border-b border-border-subtle bg-md-surface-container xl:hidden"
      onKeyDown={event => {
        if (event.key !== "Escape" || !event.currentTarget.open) return;
        event.stopPropagation();
        event.currentTarget.open = false;
        compact.current?.focus();
      }}>
      <summary ref={compact} aria-label="Project navigation" title="Project navigation"
        className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">
        <PanelTop aria-hidden="true" className="size-5 shrink-0" />
        <span dir="auto" className="min-w-0 flex-1 truncate">{title}</span>
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open:rotate-180" />
      </summary>
      {renderLinks(true)}
    </details>
    <details open data-project-navigation="wide"
      className="group hidden shrink-0 border-e border-border-subtle bg-md-surface-container xl:sticky xl:top-[var(--site-header-height,5rem)] xl:block xl:self-start xl:open:w-52"
      onKeyDown={event => {
        if (event.key !== "Escape" || !event.currentTarget.open) return;
        event.stopPropagation();
        event.currentTarget.open = false;
        desktop.current?.focus();
      }}>
      <summary ref={desktop} aria-label="Project sidebar" title="Project sidebar"
        className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">
        <PanelLeft aria-hidden="true" className="size-5 shrink-0" />
        <span dir="auto" className="hidden min-w-0 flex-1 truncate group-open:block">{title}</span>
      </summary>
      {renderLinks(false)}
    </details>
    <div className="flex min-w-0 flex-1 flex-col">{children}</div>
  </div>;
}
