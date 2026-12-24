"use client";

import { Check, ChevronDown, Ellipsis, FolderOpen, FolderPlus, LayoutList } from "lucide-react";
import { GuardedWorkspaceLink } from "./guarded-workspace-link";
import { MOBILE_HEADER_ACTION, restoreHeaderControlFocus } from "./mobile-header-actions";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { PROJECT_READER_SELECTION, projectCreationHref, projectPassageHref, type ReaderProject } from "@/lib/project-passage";
import { parseVerseQuery } from "@/lib/reader-types";

type Passage = { book: string; chapter: number; verse?: number };
type Selected = Passage & { pathname: string; requested: string | null };
const choice = "flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring";

/** One project destination, available wherever the site header is shown. */
export function ProjectPassagePicker({ projects }: { projects: ReaderProject[] }) {
  const pathname = usePathname() ?? "";
  const query = useSearchParams();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Selected | null>(null);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const projectSlug = /^\/projects\/([^/]+)/.exec(pathname)?.[1];
  const active = projects.find(item => item.slug === projectSlug);
  const route = /^(?:\/read|\/projects\/[^/]+\/commentary)\/([^/]+)\/(\d+)$/.exec(pathname);
  const current = selected?.pathname === pathname && selected.requested === query.get("v") ? selected : route
    ? { book: route[1], chapter: Number(route[2]), verse: parseVerseQuery(query.get("v") ?? undefined)?.start }
    : undefined;
  const titleCounts = new Map<string, number>();
  for (const project of projects) titleCounts.set(project.title, (titleCounts.get(project.title) ?? 0) + 1);
  const label = active ? `Project menu, current: ${active.title}` : "Project menu";

  useEffect(() => {
    function select(event: Event) { setSelected((event as CustomEvent<Selected>).detail); }
    window.addEventListener(PROJECT_READER_SELECTION, select);
    return () => window.removeEventListener(PROJECT_READER_SELECTION, select);
  }, []);

  useEffect(()=>{const launch=(e:Event)=>{if((e as CustomEvent).detail==="projects")setOpen(true);};window.addEventListener(MOBILE_HEADER_ACTION,launch);return()=>window.removeEventListener(MOBILE_HEADER_ACTION,launch);},[]);
  useEffect(() => {
    if (!open) return;
    (panel.current?.querySelector<HTMLElement>("a[aria-current]") ?? panel.current?.querySelector<HTMLElement>("a"))?.focus();
    function dismiss(event: Event) {
      if (document.querySelector("dialog[data-dx-action-confirmation][open]")) return;
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (document.querySelector("dialog[data-dx-action-confirmation][open]") || event.key !== "Escape") return;
      event.preventDefault();
      setOpen(false);
      restoreHeaderControlFocus(trigger.current);
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return <div ref={root} className="relative shrink-0">
    <button ref={trigger} data-mobile-header-direct type="button" aria-label={label} aria-haspopup="dialog" aria-controls={id}
      aria-expanded={open} title={label}
      className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full px-1.5 hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      onClick={() => setOpen(current => !current)}>
      <FolderOpen className="size-5 shrink-0" aria-hidden="true" strokeWidth={1.5} />
      <ChevronDown className="size-3 shrink-0" aria-hidden="true" strokeWidth={1.5} />
    </button>
    {open && <div ref={panel} id={id} role="dialog" aria-labelledby={`${id}-label`}
      className="dx-scroll absolute end-0 top-full z-40 mt-2 grid max-h-[min(65dvh,24rem)] w-[min(18rem,calc(100vw-2rem))] gap-1 overflow-auto overscroll-contain rounded-2xl bg-md-dialog ring-1 ring-border-subtle p-2 shadow-xl">
      <h2 id={`${id}-label`} className="px-3 pt-2 text-xs font-semibold text-fg-secondary">Projects</h2>
      {projects.map(item => {
        const detailLabel = `View details for ${item.title}${(titleCounts.get(item.title) ?? 0) > 1 ? ` (${item.slug})` : ""}`;
        return (
          <div key={item.slug} className="flex min-w-0 items-center gap-1">
            <GuardedWorkspaceLink
              href={current ? projectPassageHref(item.slug, current.book, current.chapter, current.verse) : projectPassageHref(item.slug, "genesis", 1)}
              aria-current={item.slug === projectSlug ? "page" : undefined} className={`${choice} flex-1`} onNavigate={() => setOpen(false)}>
              <FolderOpen className="size-4 shrink-0" aria-hidden="true" strokeWidth={1.5} />
              <span className="min-w-0 flex-1 wrap-anywhere">{item.title}</span>
              {item.slug === projectSlug && <Check className="size-4 shrink-0" aria-hidden="true" />}
            </GuardedWorkspaceLink>
            <GuardedWorkspaceLink href={`/projects/${encodeURIComponent(item.slug)}`}
              aria-label={detailLabel} title={detailLabel}
              className={`${choice} min-w-11 shrink-0 justify-center rounded-full px-0`}
              onNavigate={() => setOpen(false)}>
              <Ellipsis className="size-5" aria-hidden="true" />
            </GuardedWorkspaceLink>
          </div>
        );
      })}
      <div className="grid gap-1 border-t border-border-subtle pt-1">
        <GuardedWorkspaceLink href={projectCreationHref(current)} className={choice} onNavigate={() => setOpen(false)}>
          <FolderPlus className="size-4 shrink-0" aria-hidden="true" strokeWidth={1.5} /> Create project
        </GuardedWorkspaceLink>
        <GuardedWorkspaceLink href="/projects" className={choice} onNavigate={() => setOpen(false)}>
          <LayoutList className="size-4 shrink-0" aria-hidden="true" strokeWidth={1.5} /> All projects
        </GuardedWorkspaceLink>
      </div>
    </div>}
  </div>;
}
