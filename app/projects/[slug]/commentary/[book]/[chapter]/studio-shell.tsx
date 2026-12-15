"use client";

import { FilePenLine, MessageCircle, X } from "lucide-react";
import { createContext, useContext, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ProjectPassagePicker } from "@/app/components/project-passage-picker";
import type { ReaderProject } from "@/lib/project-passage";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";

const query = "(max-width: 767px)";
const desktop = () => false;
function subscribe(cb: () => void) {
  const m = window.matchMedia(query);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}
const screen = () => window.matchMedia(query).matches;
const Selection = createContext<{ id: string; select: (id: string) => void }>({ id: "", select: () => {} });

export function StudioShell({ initial, reader, panels, projects, project, book, chapter, numbers }: {
  initial: string; reader: ReactNode; panels: Record<string, ReactNode>;
  projects: ReaderProject[]; project: string; book: string; chapter: number; numbers: Record<string, number>;
}) {
  const [selected, setSelected] = useState(initial);
  const [visited, setVisited] = useState(() => new Set([initial]));
  const mobile = useSyncExternalStore(subscribe, screen, desktop);
  const sheet = useRef<HTMLDialogElement>(null);
  const title = useId();
  const panel = Object.entries(panels).filter(([id]) => visited.has(id)).map(([id, content]) => (
    <div key={id} hidden={id !== selected}>
      <div className="grid min-w-0 gap-3">{content}</div>
    </div>
  ));

  function select(id: string) {
    setSelected(id);
    setVisited(previous => previous.has(id) ? previous : new Set([...previous, id]));
    if (mobile && sheet.current && !sheet.current.open) sheet.current.showModal();
  }

  useEffect(() => {
    if (!mobile && sheet.current?.open) sheet.current.close();
  }, [mobile]);

  const projectPicker = <ProjectPassagePicker projects={projects} project={project} book={book} chapter={chapter} verse={numbers[selected]} />;

  return (
    <Selection.Provider value={{ id: selected, select }}>
      <div className="grid min-w-0 grid-cols-1 items-start gap-5 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-8">
        <section aria-label="Scripture reader" className="min-w-0">
          <div className="mb-3 flex justify-start md:hidden">{projectPicker}</div>
          {reader}
        </section>
        {!mobile && (
          <aside aria-label="Commentary panel" className="hidden min-w-0 self-start rounded-3xl border border-border-strong bg-surface-elevated md:sticky md:top-[calc(var(--site-header-height,5rem)+1rem)] md:block md:max-h-[calc(100dvh-var(--site-header-height,5rem)-2rem)] md:overflow-y-auto md:overscroll-contain">
            <div className="grid gap-3 p-4 lg:p-5">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-border-strong pb-3">
                <span className="inline-flex items-center gap-2 text-sm font-semibold"><FilePenLine aria-hidden="true" className="size-4" /> Commentary</span>
                {projectPicker}
              </div>
              {panel}
            </div>
          </aside>
        )}
        <dialog ref={sheet} aria-labelledby={title}
          onClick={(e) => { if (e.target === e.currentTarget) sheet.current?.close(); }}
          className="studio-commentary-sheet fixed inset-y-0 right-0 left-auto m-0 h-[100dvh] max-h-none w-[min(100%,30rem)] max-w-full overflow-y-auto overscroll-contain rounded-s-3xl border border-border-strong bg-surface-elevated p-0 text-fg-primary shadow-xl backdrop:bg-scrim/45 md:hidden">
          {mobile && <div className="grid min-h-full content-start gap-3">
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border-strong bg-surface px-4 py-2">
              <h2 id={title} className="inline-flex items-center gap-2 font-semibold"><FilePenLine aria-hidden="true" className="size-4" /> Commentary</h2>
              <button type="button" aria-label="Close commentary" onClick={() => sheet.current?.close()} className={`${accountSecondaryButtonClass} min-w-11 px-0`}>
                <X aria-hidden="true" className="size-4" />
              </button>
            </div>
            <div className="grid gap-3 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{panel}</div>
          </div>}
        </dialog>
      </div>
    </Selection.Provider>
  );
}

export function VerseCard({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  const selection = useContext(Selection);
  const active = selection.id === id;
  const trigger = useRef<HTMLButtonElement>(null);
  return <article id={id} aria-labelledby={`${id}-commentary-trigger`}
    className={`grid cursor-pointer scroll-mt-32 gap-3 rounded-2xl border p-3 transition-colors motion-reduce:transition-none sm:p-4 ${active ? "border-border-control bg-surface" : "border-border-subtle hover:border-border-strong hover:bg-surface-elevated"}`}
    onClick={event => {
      const target = event.target;
      if (!(target instanceof Element) || target.closest("a, button, input, select, textarea, label, summary, form, [role=button], [contenteditable], [data-verse-action]")) return;
      if (window.getSelection()?.toString()) return;
      // Focus the native trigger so the phone dialog can restore focus on close.
      trigger.current?.focus({ preventScroll: true });
      selection.select(id);
    }}>
    <div className="flex min-h-11 items-center justify-between gap-2">
      <span className="font-mono text-xs font-semibold text-fg-secondary-elevated">Verse {label}</span>
      <button ref={trigger} id={`${id}-commentary-trigger`} type="button" aria-pressed={active}
        aria-label={`Open commentary for verse ${label}`}
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-secondary-elevated hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-focus-ring"
        onClick={() => selection.select(id)}>
        <MessageCircle aria-hidden="true" className="size-4" strokeWidth={1.5} />
      </button>
    </div>
    {children}
  </article>;
}
