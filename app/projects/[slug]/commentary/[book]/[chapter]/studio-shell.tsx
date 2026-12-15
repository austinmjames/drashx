"use client";

import { ChevronRight, FilePenLine, X } from "lucide-react";
import { createContext, useContext, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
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

export function StudioShell({ initial, reader, panels }: {
  initial: string; reader: ReactNode; panels: Record<string, ReactNode>;
}) {
  const [selected, setSelected] = useState(initial);
  const mobile = useSyncExternalStore(subscribe, screen, desktop);
  const sheet = useRef<HTMLDialogElement>(null);
  const title = useId();
  const panel = panels[selected];

  function select(id: string) {
    setSelected(id);
    if (mobile && sheet.current && !sheet.current.open) sheet.current.showModal();
  }

  useEffect(() => {
    if (!mobile && sheet.current?.open) sheet.current.close();
  }, [mobile]);

  return (
    <Selection.Provider value={{ id: selected, select }}>
      <div className="grid min-w-0 grid-cols-1 items-start gap-5 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-8">
        <section aria-label="Scripture reader" className="min-w-0">
          {reader}
        </section>
        {!mobile && (
          <aside aria-label="Commentary panel" className="hidden min-w-0 self-start rounded-3xl border border-border-strong bg-surface-elevated md:sticky md:top-[calc(var(--site-header-height,5rem)+1rem)] md:block md:max-h-[calc(100dvh-var(--site-header-height,5rem)-2rem)] md:overflow-y-auto md:overscroll-contain">
            <div className="grid gap-3 p-4 lg:p-5">{panel}</div>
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

export function VerseSelect({ id, label }: { id: string; label: string }) {
  const selection = useContext(Selection);
  return <button type="button" aria-pressed={selection.id === id} aria-label={`Commentary for verse ${label}`}
    className={`${accountSecondaryButtonClass} w-fit aria-pressed:border-inverted aria-pressed:bg-inverted aria-pressed:text-fg-inverted`}
    onClick={() => selection.select(id)}>
    Verse {label}<ChevronRight aria-hidden="true" className="size-4" />
  </button>;
}
