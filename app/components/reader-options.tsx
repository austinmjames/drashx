"use client";

import { Monitor, Moon, SlidersHorizontal, Sun, X } from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useOverlayScroll } from "@/app/components/use-overlay-scroll";
import { useReaderPrefs } from "@/app/components/use-reader-prefs";
import { FONT_STEP_LABELS, updateReaderPrefs, type FontStep } from "@/lib/reader-prefs";

const control =
  "inline-flex min-h-11 items-center justify-center rounded border border-border-control px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:pointer-events-none disabled:opacity-[0.45]";

function usePhone(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia("(max-width: 767px)");
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(max-width: 767px)").matches,
    () => true,
  );
}

/**
 * Font size, theme, side-by-side or stacked layout, and Hebrew pointing.
 * A phone opens this as a bottom sheet. Wider screens get a popover.
 */
export function ReaderOptions() {
  const phone = usePhone();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  function close() {
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const returnTo = triggerRef.current;
    const root = panelRef.current;
    const focusable = () =>
      root
        ? [...root.querySelectorAll<HTMLElement>("button:not([disabled]), [href], input:not([disabled])")].filter(
            (element) => element.tabIndex !== -1,
          )
        : [];
    focusable()[0]?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== "Tab" || !root) return;
      const items = focusable();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    function onPointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest("[data-reader-options]")) return;
      close();
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    const previousOverflow = document.body.style.overflow;
    if (phone) document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
      document.body.style.overflow = previousOverflow;
      returnTo?.focus();
    };
  }, [open, phone]);

  useOverlayScroll(panelRef, open);

  const panel = (
    <div
      ref={panelRef}
      id="reader-options"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-reader-options
      className={
        phone
          ? "dx-scroll fixed inset-x-0 bottom-0 z-50 max-h-[85vh] overflow-auto rounded-t-2xl border-t border-border-strong bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-fg-primary"
          : "dx-scroll absolute right-0 z-40 mt-2 max-h-[70vh] w-80 overflow-auto rounded border border-border-strong bg-surface p-4 text-fg-primary shadow-lg"
      }
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id={titleId} className="font-display text-[20px] leading-[1.35] font-semibold">
          Reader options
        </h2>
        <button type="button" className={`${control} min-w-11 px-0 text-fg-primary`} aria-label="Close options" onClick={close}>
          <X className="size-4" strokeWidth={1.5} aria-hidden />
        </button>
      </div>

      <ReaderOptionsFields />
    </div>
  );

  return (
    <div className="relative" data-reader-options>
      <button
        ref={triggerRef}
        type="button"
        className={`${control} text-fg-primary`}
        aria-expanded={open}
        aria-controls="reader-options"
        aria-haspopup="dialog"
        onClick={() => setOpen((current) => !current)}
      >
        <SlidersHorizontal className="size-4" strokeWidth={1.5} aria-hidden />
        Options
      </button>
      {open && phone
        ? createPortal(
            <>
              <button type="button" className="fixed inset-0 z-40 bg-inverted/40" aria-label="Close options" onClick={close} />
              {panel}
            </>,
            document.body,
          )
        : null}
      {open && !phone ? panel : null}
    </div>
  );
}

/** The same controls as the reader menu, inline on the settings page. */
export function ReaderOptionsFields() {
  const prefs = useReaderPrefs();
  return (
    <div>
      <StepControl
        label="Font size"
        step={prefs.fontStep}
        onChange={(fontStep) => updateReaderPrefs({ fontStep })}
      />

      <SwitchRow
        label="Separate original size"
        checked={prefs.originalFontStep != null}
        onChange={(checked) => updateReaderPrefs({ originalFontStep: checked ? prefs.fontStep : null })}
      />
      {prefs.originalFontStep != null ? (
        <StepControl
          label="Original size"
          step={prefs.originalFontStep}
          onChange={(originalFontStep) => updateReaderPrefs({ originalFontStep })}
        />
      ) : null}

      <Choice
        label="Theme"
        hint="Ctrl or ⌘ Shift L"
        value={prefs.theme}
        options={[
          ["light", "Light", Sun],
          ["dark", "Dark", Moon],
          ["system", "System", Monitor],
        ]}
        onChange={(theme) => updateReaderPrefs({ theme })}
      />

      <Choice
        label="Layout"
        hint="Ctrl or ⌘ Shift P"
        value={prefs.layout}
        options={[
          ["side", "Side by side"],
          ["stacked", "Stacked"],
        ]}
        onChange={(layout) => updateReaderPrefs({ layout })}
      />
      <p className="mb-4 text-[13px] leading-[1.5] text-fg-secondary md:hidden">
        On a phone the original stays above the English.
      </p>

      <SwitchRow label="Vowels" checked={prefs.vowels} onChange={(vowels) => updateReaderPrefs({ vowels })} />
      <SwitchRow
        label="Cantillation"
        checked={prefs.cantillation}
        onChange={(cantillation) => updateReaderPrefs({ cantillation })}
      />
      <p className="mb-4 text-[13px] leading-[1.5] text-fg-secondary">
        Maqaf and sof pasuq stay. The stored text does not change.
      </p>

      <Choice
        label="Show"
        value={prefs.show}
        options={[
          ["both", "Both"],
          ["original", "Original"],
          ["translation", "English"],
        ]}
        onChange={(show) => updateReaderPrefs({ show })}
      />
    </div>
  );
}

function StepControl({
  label,
  step,
  onChange,
}: {
  label: string;
  step: FontStep;
  onChange: (step: FontStep) => void;
}) {
  const labelId = useId();
  return (
    <div className="mb-4" role="group" aria-labelledby={labelId}>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <span id={labelId} className="text-sm font-medium">
          {label}
        </span>
        <span className="text-[13px] text-fg-secondary">{FONT_STEP_LABELS[step]}</span>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          className={`${control} min-w-11 flex-1 text-fg-primary`}
          aria-label={`Smaller ${label.toLowerCase()}`}
          disabled={step === 0}
          onClick={() => onChange((step - 1) as FontStep)}
        >
          Smaller
        </button>
        <button
          type="button"
          className={`${control} min-w-11 flex-1 text-fg-primary`}
          aria-label={`Larger ${label.toLowerCase()}`}
          disabled={step === 4}
          onClick={() => onChange((step + 1) as FontStep)}
        >
          Larger
        </button>
      </div>
    </div>
  );
}

function SwitchRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className="mb-3 flex min-h-11 w-full items-center justify-between gap-3 text-left text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      onClick={() => onChange(!checked)}
    >
      <span>{label}</span>
      <span
        className={`relative h-6 w-11 shrink-0 rounded-full border border-border-control ${checked ? "bg-inverted" : "bg-surface"}`}
        aria-hidden
      >
        <span
          className={`absolute top-0.5 size-5 rounded-full bg-canvas ${checked ? "left-5" : "left-0.5"}`}
        />
      </span>
    </button>
  );
}

function Choice<T extends string>({
  label,
  hint,
  value,
  options,
  onChange,
}: {
  label: string;
  hint?: string;
  value: T;
  options: Array<[T, string, typeof Sun?]>;
  onChange: (value: T) => void;
}) {
  const labelId = useId();
  return (
    <div className="mb-4" role="group" aria-labelledby={labelId}>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <span id={labelId} className="text-sm font-medium">
          {label}
        </span>
        {hint ? <span className="font-mono text-[11px] leading-[1.2] text-fg-secondary">{hint}</span> : null}
      </div>
      <div className="flex flex-wrap gap-2">
        {options.map(([option, text, Icon]) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            className={`${control} ${value === option ? "border-inverted bg-inverted text-fg-inverted" : "text-fg-primary"}`}
            onClick={() => onChange(option)}
          >
            {Icon ? <Icon className="mr-1.5 size-4" strokeWidth={1.5} aria-hidden /> : null}
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}
