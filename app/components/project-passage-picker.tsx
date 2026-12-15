"use client";

import { BookOpen, Check, ChevronDown, FolderOpen, X } from "lucide-react";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { useOverlayScroll } from "@/app/components/use-overlay-scroll";
import { projectPassageHref, publicPassageHref, type ReaderProject } from "@/lib/project-passage";

export function ProjectPassagePicker({ projects, project, book, chapter, verse }: {
  projects: ReaderProject[]; project?: string; book: string; chapter: number; verse?: number;
}) {
  const [open, setOpen] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  const id = useId();
  useOverlayScroll(modal, open);
  const active = projects.find(item => item.slug === project);
  const choice = "flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-focus-ring";
  const label = active?.title ?? "Public reader";
  return <>
    <button type="button" aria-label={`Switch project, current: ${label}`} aria-haspopup="dialog"
      aria-controls={id} aria-expanded={open} title={label}
      className={`${accountSecondaryButtonClass} min-w-11 max-w-48 px-2`}
      onClick={() => { modal.current?.showModal(); setOpen(true); }}>
      <FolderOpen className="size-4 shrink-0" aria-hidden="true" strokeWidth={1.5} />
      <span className={project ? "min-w-0 truncate" : "hidden truncate sm:inline"}>{active?.title ?? "Project"}</span>
      <ChevronDown aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.5} />
    </button>
    <dialog ref={modal} id={id} aria-labelledby={`${id}-label`} onClose={() => setOpen(false)}
      onClick={event => { if (event.currentTarget === event.target) modal.current?.close(); }}
      className="dx-scroll fixed inset-x-0 top-auto bottom-0 m-0 max-h-[78dvh] w-full max-w-full overflow-auto overscroll-contain rounded-t-[1.75rem] border border-border-strong bg-surface p-0 text-fg-primary shadow-xl backdrop:bg-scrim/45 md:inset-0 md:m-auto md:h-fit md:max-w-md md:rounded-[1.75rem]">
      <div className="grid gap-2 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-3 px-2">
          <h2 id={`${id}-label`} className="font-display text-lg font-semibold">Switch project</h2>
          <button type="button" aria-label="Close project switcher" onClick={() => modal.current?.close()}
            className={`${accountSecondaryButtonClass} min-w-11 px-0`}><X className="size-4" aria-hidden="true" /></button>
        </div>
        <Link href={publicPassageHref(book, chapter, verse)} aria-current={!project ? "page" : undefined}
          className={choice} onClick={() => modal.current?.close()}>
          <BookOpen className="size-4 shrink-0" aria-hidden="true" strokeWidth={1.5} /> <span className="min-w-0 flex-1">Public reader</span>
          {!project && <Check className="size-4 shrink-0" aria-hidden="true" />}
        </Link>
        {projects.length > 0 && <p className="border-t border-border-subtle px-3 pt-2 text-xs font-semibold text-fg-secondary">My projects</p>}
        {projects.map(item => <Link key={item.slug} href={projectPassageHref(item.slug, book, chapter, verse)}
          aria-current={item.slug === project ? "page" : undefined} className={choice} onClick={() => modal.current?.close()}>
          <FolderOpen className="size-4 shrink-0" aria-hidden="true" strokeWidth={1.5} />
          <span className="min-w-0 flex-1 wrap-anywhere">{item.title}</span>
          {item.slug === project && <Check className="size-4 shrink-0" aria-hidden="true" />}
        </Link>)}
      </div>
    </dialog>
  </>;
}
