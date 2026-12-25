"use client";

import { Ban, RotateCcw, Shuffle, Undo2 } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useActionConfirmation } from "./action-confirmation";
import { Carousel } from "./carousel";
import { dialogSurfaceClass } from "./dialog-surface";
import { EditorFooter, editorToolClass } from "./editor-chrome";
import { segmentClass, segmentTrackClass } from "./segment-class";
import { StatusNotice } from "./status-notice";
import { Switch } from "./switch";

/** One question in the builder. Tiles draw each answer ("none" is a plain crossed circle), swatches show only its color in one row (with the same crossed circle), a slider steps through them in order,
 * and a toggle switches between the first and the second. */
export type LookField<T> = { key: string & keyof T; label: string; options: readonly string[]; swatch?: (value: string) => string; slider?: boolean; toggle?: boolean; name?: (value: string) => string; extra?: ReactNode };
export type LookGroup<T> = { key: string; label: string; fields: LookField<T>[] };

/** "side-part" reads "Side part". */
export const lookName = (value: string) => { const words = value.replaceAll("-", " "); return words[0].toUpperCase() + words.slice(1); };

/** Makes an avatar or a project icon (#332): the result on top, one group of choices at a time, and
 * the same bottom row as every editor. `onSave` gets null when the person went back to the default. */
export function LookBuilder<T extends Record<string, unknown>>({ title, note, initial, isDefault, fallback, groups, draw, drawDefault, change, shuffle, valid = () => true, saving = false, error, onSave, onClose }: {
  title: string; note?: string;
  initial: T; isDefault: boolean;
  /** Where the default starts from when someone goes on to change it. */
  fallback: T;
  groups: (value: T, set: (next: Partial<T>) => void) => LookGroup<T>[];
  draw: (value: T, className: string, field?: string) => ReactNode; drawDefault: (className: string) => ReactNode;
  change?: (value: T, next: Partial<T>) => T; shuffle: (value: T) => T; valid?: (value: T) => boolean;
  saving?: boolean; error?: string;
  onSave: (value: T | null) => void; onClose: () => void;
}) {
  const start = { value: initial, plain: isDefault };
  const [history, setHistory] = useState<{ value: T; plain: boolean; slid?: string }[]>([start]), now = history[history.length - 1];
  const [tab, setTab] = useState(0);
  const id = useId(), dialog = useRef<HTMLDialogElement>(null), heading = useRef<HTMLHeadingElement>(null), panel = useRef<HTMLDivElement>(null), tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const { confirm, confirmationDialog } = useActionConfirmation();
  const merge = change ?? ((value: T, next: Partial<T>) => ({ ...value, ...next }));
  const push = (value: T, plain = false) => setHistory(all => {
    const last = all[all.length - 1];
    return last.plain === plain && JSON.stringify(last.value) === JSON.stringify(value) ? all : [...all, { value, plain }].slice(-50);
  });
  const set = (next: Partial<T>) => push(merge(now.value, next));
  /** Dragging a slider is one step to undo, not one for every stop on the way. */
  const slide = (key: string & keyof T, next: string) => setHistory(past => {
    const last = past[past.length - 1], value = merge(last.value, { [key]: next } as Partial<T>), step = { value, plain: false, slid: key as string };
    return last.slid === key ? [...past.slice(0, -1), step] : [...past, step].slice(-50);
  });
  const all = groups(now.value, set), group = all[tab];
  const same = now.plain === start.plain && (now.plain || JSON.stringify(now.value) === JSON.stringify(initial));

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    heading.current?.focus({ preventScroll: true });
    return () => { if (element?.open) element.close(); };
  }, []);
  useEffect(() => {
    panel.current?.scrollTo({ top: 0 });
    // The chosen color starts in view.
    for (const chosen of panel.current?.querySelectorAll<HTMLElement>("[data-swatch]:has(:checked)") ?? []) {
      const row = chosen.parentElement!, at = chosen.getBoundingClientRect(), box = row.getBoundingClientRect();
      row.scrollBy({ left: at.left + at.width / 2 - box.left - box.width / 2 });
    }
  }, [tab]);

  async function close(trigger?: HTMLElement | null) {
    if (saving) return;
    if (!same && !await confirm({ title: "Discard changes?", description: "Your saved choice stays as it was.", action: "Discard changes", destructive: true }, trigger)) return;
    dialog.current?.close(); onClose();
  }
  function moveTab(event: KeyboardEvent<HTMLButtonElement>) {
    const back = getComputedStyle(event.currentTarget).direction === "rtl" ? "ArrowRight" : "ArrowLeft", forward = back === "ArrowLeft" ? "ArrowRight" : "ArrowLeft";
    const next = event.key === "Home" ? 0 : event.key === "End" ? all.length - 1 : event.key === forward ? (tab + 1) % all.length : event.key === back ? (tab - 1 + all.length) % all.length : -1;
    if (next < 0) return;
    event.preventDefault(); setTab(next); tabs.current[next]?.focus();
  }
  return <dialog ref={dialog} aria-labelledby={`${id}-title`} aria-describedby={note ? `${id}-note` : undefined} data-look-builder
    className={`${dialogSurfaceClass} fixed inset-0 m-auto h-[calc(100dvh-1rem)] max-h-[44rem] w-[calc(100%-1rem)] max-w-xl overflow-hidden p-0`}
    onCancel={event => { event.preventDefault(); void close(); }} onClick={event => { if (event.target === event.currentTarget) void close(); }}>
    <div className="flex h-full min-w-0 flex-col">
      <header className="shrink-0 px-4 pt-3 text-center">
        <h2 ref={heading} tabIndex={-1} id={`${id}-title`} className="text-base font-semibold outline-none">{title}</h2>
        {note && <p id={`${id}-note`} className="text-xs text-fg-secondary">{note}</p>}
      </header>
      <div role="img" aria-label="Preview" data-look-preview className="grid shrink-0 place-items-center py-3 [@media(max-height:30rem)]:py-1">
        {(now.plain ? drawDefault : (className: string) => draw(now.value, className))("size-32 sm:size-40 [@media(max-height:42rem)]:size-24 [@media(max-height:30rem)]:size-14")}
      </div>
      <div className="shrink-0 px-3"><div className={segmentTrackClass}>
        <Carousel label="groups"><div role="tablist" aria-label="Groups" className="flex min-w-max flex-1">
          {all.map(({ key, label }, index) => <button key={key} ref={element => { tabs.current[index] = element; }} type="button" role="tab" id={`${id}-${key}`} aria-controls={`${id}-panel`} aria-selected={tab === index} tabIndex={tab === index ? 0 : -1}
            onClick={event => { setTab(index); event.currentTarget.scrollIntoView({ block: "nearest", inline: "center" }); }} onFocus={event => event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" })} onKeyDown={moveTab} className={`${segmentClass} flex-1 whitespace-nowrap`}>{label}</button>)}
        </div></Carousel>
      </div></div>
      <div ref={panel} role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${group.key}`} className="dx-scroll grid min-h-0 flex-1 content-start gap-4 overflow-y-auto overscroll-contain p-4">
        {group.fields.map(field => field.toggle ? <Switch key={field.key} label={field.label} disabled={saving} checked={now.value[field.key] === field.options[1]} onChange={on => set({ [field.key]: field.options[on ? 1 : 0] } as Partial<T>)} /> : field.slider ? <div key={field.key} className="flex min-w-0 items-center gap-3">
          <label htmlFor={`${id}-${field.key}`} className="w-20 shrink-0 text-xs text-fg-secondary">{field.label}</label>
          <input id={`${id}-${field.key}`} type="range" aria-valuetext={`${field.options.indexOf(String(now.value[field.key])) + 1} of ${field.options.length}`} min={0} max={field.options.length - 1} step={1} disabled={saving} value={Math.max(0, field.options.indexOf(String(now.value[field.key])))} onChange={event => slide(field.key, field.options[event.target.valueAsNumber])}
            className="h-11 min-w-0 flex-1 cursor-pointer accent-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring" />
        </div> : <fieldset key={field.label} disabled={saving} className="min-w-0">
          <legend className={group.fields.filter(other => !other.toggle).length > 1 ? "mb-1 text-xs text-fg-secondary" : "sr-only"}>{field.label}</legend>
          {(() => {
            const answers = field.options.map(value => {
              const name = field.name?.(value) ?? lookName(value), chosen = !now.plain && now.value[field.key] === value;
              return <label key={value} title={name} data-swatch={field.swatch ? "" : undefined} className={`relative grid cursor-pointer place-items-center ${field.swatch ? "shrink-0" : ""}`}>
                <input type="radio" name={`${id}-${field.key}`} aria-label={name} checked={chosen} onChange={() => set({ [field.key]: value } as Partial<T>)} className="peer absolute inset-0 size-full cursor-pointer opacity-0" />
                {field.swatch
                  ? <span className="pointer-events-none grid size-11 place-items-center rounded-full border-2 border-transparent peer-checked:border-fg-primary peer-focus-visible:outline-2 peer-focus-visible:-outline-offset-2 peer-focus-visible:outline-focus-ring">{value === "none" ? <Ban aria-hidden="true" className="size-8 text-fg-secondary" strokeWidth={1.5} /> : <span className="size-8 rounded-full border border-border-control forced-color-adjust-none" style={{ background: field.swatch(value) }} />}</span>
                  : <span className="pointer-events-none grid w-full place-items-center rounded-2xl border-2 border-transparent py-1.5 peer-checked:border-fg-primary peer-checked:bg-fg-primary/5 peer-focus-visible:outline-2 peer-focus-visible:outline-focus-ring">
                    {value === "none" ? <span className="grid size-14 place-items-center text-fg-secondary"><Ban aria-hidden="true" className="size-8" strokeWidth={1.5} /></span> : draw(merge(now.value, { [field.key]: value } as Partial<T>), "size-14", field.key)}
                  </span>}
              </label>;
            });
            return field.swatch ? <Carousel label={`${field.label.toLowerCase()} choices`}>{answers}</Carousel> : <div className="grid grid-cols-[repeat(auto-fill,minmax(4rem,1fr))] gap-1">{answers}</div>;
          })()}
          {field.extra}
        </fieldset>)}
      </div>
      {error && <div className="shrink-0 px-4 pb-2"><StatusNotice tone="error">{error}</StatusNotice></div>}
      <EditorFooter save={{ label: `Save ${title.toLowerCase()}`, pending: saving, disabled: !now.plain && !valid(now.value), onClick: () => onSave(now.plain ? null : now.value) }} cancel={{ onClick: event => void close(event.currentTarget), disabled: saving }}>
        <span className="-ms-2 flex">
          <button type="button" aria-label="Undo" title="Undo" disabled={saving || history.length === 1} onClick={() => setHistory(past => past.length > 1 ? past.slice(0, -1) : past)} className={editorToolClass}><Undo2 aria-hidden="true" className="size-5" /></button>
          <button type="button" aria-label="Surprise me" title="Surprise me" disabled={saving} onClick={() => push(shuffle(now.value))} className={editorToolClass}><Shuffle aria-hidden="true" className="size-5" /></button>
          <button type="button" aria-label="Use the default" title="Use the default" disabled={saving || now.plain} onClick={() => push(fallback, true)} className={editorToolClass}><RotateCcw aria-hidden="true" className="size-5" /></button>
        </span>
      </EditorFooter>
    </div>
    {confirmationDialog}
  </dialog>;
}
