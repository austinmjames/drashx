"use client";

import Link from "next/link";
import { BookOpen, Check, Columns2, Languages, Minus, Monitor, Moon, Rows2, SlidersHorizontal, Sun, Type, X } from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { MOBILE_HEADER_ACTION, restoreHeaderControlFocus } from "./mobile-header-actions";
import { readerLocation } from "@/lib/reader-navigation";
import { createPortal } from "react-dom";
import type { ReaderChapter } from "@/lib/reader-types";
import {OriginalSourceSelector,originalDefaultTitle,useOriginalSource} from "./public-original-source";
import { PublicTranslationSelector } from "@/app/components/public-translation-choice";
import { chapterDisplayOptions,useSectionDisplayOptions, type ChapterDisplayOptions,type SectionDisplayOptions } from "@/app/components/reader-display-options";
import { useOverlayScroll } from "@/app/components/use-overlay-scroll";
import {setInterlinear,useInterlinear} from "@/app/components/use-interlinear";
import { useReaderPrefs } from "@/app/components/use-reader-prefs";
import { COVERAGE_COLORS,COVERAGE_LABELS,chooseCoverageColor,resolveCoverageColor,type CoverageLane,type ReaderCoveragePrefs } from "@/lib/reader-coverage";
import { FONT_STEP_LABELS, updateReaderPrefs, type FontStep, type ThemePreference } from "@/lib/reader-prefs";

const themeOptions: Array<[ThemePreference,string,typeof Sun]> = [ ["light","Light",Sun], ["sepia","Sepia",BookOpen], ["dark","Dark",Moon], ["system","System",Monitor] ];

const control =
  "inline-flex min-h-11 items-center justify-center rounded-full border border-border-control px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:pointer-events-none disabled:opacity-[0.45]";

function useNarrowViewport(maxWidth=767): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(`(max-width: ${maxWidth}px)`);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia(`(max-width: ${maxWidth}px)`).matches,
    () => true,
  );
}

/**
 * Font size, theme, side-by-side or stacked layout, and Hebrew pointing.
 * A phone opens this as a bottom sheet. Wider screens get a popover.
 */
export function ReaderHeaderOptions() {
  const path = usePathname() ?? "";
  const location = readerLocation(path);
  const section=useSectionDisplayOptions(path);
  return !location && section ? <ReaderOptions key={path} chapter={null} section={section}/> : null;
}

export function ReaderPaneOptions({chapter,project,active}: {chapter: ReaderChapter; project?: string; active:boolean}) {
  return <ReaderOptions chapter={chapterDisplayOptions(chapter)} project={project} inline active={active} />;
}

function ReaderOptions({ chapter, project,section,inline=false,active=true }: { project?: string; chapter: ChapterDisplayOptions | null;section?:SectionDisplayOptions;inline?:boolean;active?:boolean }) {
  const phone = useNarrowViewport();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const panelId = `${titleId}-options`;

  function close() {
    setOpen(false);
  }
  useEffect(()=>{if(!active)return;const launch=(e:Event)=>{if((e as CustomEvent).detail==="reader"&&(!inline||triggerRef.current?.getClientRects().length))setOpen(true);};window.addEventListener(MOBILE_HEADER_ACTION,launch);return()=>window.removeEventListener(MOBILE_HEADER_ACTION,launch);},[active,inline]);

  useEffect(() => {
    if (!open) return;
    const returnTo = triggerRef.current;
    const root = panelRef.current;
    const focusable = () =>
      root
        ? [...root.querySelectorAll<HTMLElement>("button:not([disabled]), [href], input:not([disabled]), select:not([disabled])")].filter(
            (element) => element.tabIndex !== -1 && element.getClientRects().length > 0,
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
      if (root?.contains(target) || returnTo?.parentElement?.contains(target)) return;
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
      restoreHeaderControlFocus(returnTo);
    };
  }, [open, phone]);

  useOverlayScroll(panelRef, open);

  const panel = (
    <div
      ref={panelRef}
      id={panelId}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-reader-options
      className={
        phone
          ? "dx-scroll fixed inset-x-0 bottom-0 z-50 max-h-[85vh] overflow-auto rounded-t-2xl bg-md-dialog p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-fg-primary"
          : "dx-scroll absolute end-0 z-40 mt-2 max-h-[70vh] w-[min(20rem,calc(100vw-2rem))] overflow-auto rounded-2xl bg-md-dialog ring-1 ring-border-subtle p-4 text-fg-primary shadow-lg"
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

      {section?<SectionReaderOptionsFields section={section}/>:<ReaderOptionsFields chapter={chapter} project={project} />}
    </div>
  );

  return (
    <div className="relative" data-reader-options>
      <button
        ref={triggerRef}
        data-mobile-header-direct={inline ? undefined : true}
        type="button"
        className={`${control} min-w-11 px-0 text-fg-primary`}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-haspopup="dialog"
        aria-label="Reader options"
        title="Reader options"
        onClick={() => setOpen((current) => !current)}
      >
        <SlidersHorizontal className="size-4" strokeWidth={1.5} aria-hidden />
      </button>
      {open && phone
        ? createPortal(
            <>
              <button type="button" className="fixed inset-0 z-40 bg-scrim/45" aria-label="Close options" onClick={close} />
              {panel}
            </>,
            document.body,
          )
        : null}
      {open && !phone ? panel : null}
    </div>
  );
}

function ReaderOptionsFields({ chapter, project }: { chapter: ChapterDisplayOptions | null; project?: string }) {
  const prefs = useReaderPrefs();
  const interlinear=useInterlinear(project,chapter?.slug??"");
  const selectedSource=useOriginalSource(chapter?.slug??"",project);
  const alternativeSource=chapter?.publicOriginalChoices.some(choice=>choice.slug===selectedSource)??false;
  const stackOnly = useNarrowViewport(project ? 1023 : 767);
  const originalStep = prefs.originalFontStep ?? prefs.fontStep;
  return (
    <div>
      <Choice
        label="Languages"
        value={prefs.show}
        options={[
          ["both", "Both", Languages],
          ["original", chapter?.hasHebrew&&!alternativeSource ? "Hebrew" : "Original", Type],
          ["translation", "English", Languages],
        ]}
        onChange={(show) => updateReaderPrefs({ show })}
      />

      {prefs.show === "both" && !stackOnly && (
        <Choice
          label="Layout"
          value={prefs.layout}
          options={[
            ["side", "Side by side", Columns2],
            ["stacked", "Stacked", Rows2],
          ]}
          onChange={(layout) => updateReaderPrefs({ layout })}
        />
      )}

      {chapter&&chapter.publicOriginalChoices.length>0&&prefs.show!=="translation"&&<OriginalSourceSelector book={chapter.slug} project={project} choices={chapter.publicOriginalChoices} defaultTitle={originalDefaultTitle(chapter.originalDirection)}/>}
      {chapter && (chapter.publicTranslationChoices.length ? (
        <PublicTranslationSelector project={project} book={chapter.slug} defaultTitle={chapter.translationTitle}
          choices={chapter.publicTranslationChoices}
          onChoose={edition => { if (edition && prefs.show === "original") updateReaderPrefs({ show: "both" }); }} />
      ) : <p className="mb-4 text-sm text-fg-secondary">No alternate English edition is available for this chapter.</p>)}

      {chapter?.hasInterlinear&&!alternativeSource&&prefs.show!=="translation"&&<fieldset className="mb-4 min-w-0"><legend className="mb-1.5 text-sm font-semibold">Word study</legend><SwitchRow label="Interlinear glosses" checked={interlinear} onChange={enabled=>setInterlinear(project,chapter.slug,enabled)}/><p className="text-[13px] leading-[1.5] text-fg-secondary">Short dictionary glosses below matching original words, not a translation. Unaligned or missing glosses are left blank. <Link prefetch={false} className="text-md-primary underline" href="/legal/attributions">Sources and credits</Link>.</p></fieldset>}
      {chapter?.hasHebrew && !alternativeSource && prefs.show !== "translation" && <fieldset className="mb-4 min-w-0">
        <legend className="mb-1.5 text-sm font-semibold">Hebrew options</legend>
        <SwitchRow label="Vowels" checked={prefs.vowels} onChange={(vowels) => updateReaderPrefs({ vowels })} />
        <SwitchRow label="Cantillation marks" checked={prefs.cantillation} onChange={(cantillation) => updateReaderPrefs({ cantillation })} />
        <p className="text-[13px] leading-[1.5] text-fg-secondary">These settings affect display only. Maqaf and sof pasuq stay visible.</p>
      </fieldset>}

      <StepControl
        label="Original size"
        step={originalStep}
        onChange={(step) =>
          updateReaderPrefs(prefs.originalFontStep == null ? { fontStep: step } : { originalFontStep: step })
        }
      />

      <SwitchRow
        label="Different translation size"
        checked={prefs.originalFontStep != null}
        onChange={(checked) =>
          updateReaderPrefs(checked ? { originalFontStep: originalStep } : { fontStep: originalStep, originalFontStep: null })
        }
      />
      {prefs.originalFontStep != null ? (
        <StepControl label="Translation size" step={prefs.fontStep} onChange={(fontStep) => updateReaderPrefs({ fontStep })} />
      ) : null}

      {project&&<fieldset className="mb-4 min-w-0">
        <legend className="mb-2 text-sm font-semibold">Project coverage</legend>
        <p className="mb-3 text-[13px] leading-[1.5] text-fg-secondary">Continuous margin lines show saved work. Gaps show untouched verses.</p>
        <SwitchRow label="Commentary coverage" checked={prefs.coverage.showCommentary}
          onChange={showCommentary=>updateReaderPrefs({coverage:{...prefs.coverage,showCommentary}})} />
        {prefs.coverage.showCommentary&&<CoverageSwatches lane="commentary" prefs={prefs.coverage}/>}
        <SwitchRow label="Edited translation coverage" checked={prefs.coverage.showTranslation}
          onChange={showTranslation=>updateReaderPrefs({coverage:{...prefs.coverage,showTranslation}})} />
        {prefs.coverage.showTranslation&&<CoverageSwatches lane="translation" prefs={prefs.coverage}/>}
      </fieldset>}
      <Choice
        label="Theme"
        value={prefs.theme}
        options={themeOptions}
        onChange={(theme) => updateReaderPrefs({ theme })}
      />
    </div>
  );
}

function SectionReaderOptionsFields({section}:{section:SectionDisplayOptions}) {
  const prefs=useReaderPrefs();
  const originalStep=prefs.originalFontStep??prefs.fontStep;
  const both=section.hasOriginal&&section.hasTranslation;
  return <div>
    {section.hasOriginal&&<StepControl label="Original size" step={originalStep}
      onChange={step=>updateReaderPrefs(prefs.originalFontStep==null?{fontStep:step}:{originalFontStep:step})}/>}
    {both&&<SwitchRow label="Different translation size" checked={prefs.originalFontStep!=null}
      onChange={checked=>updateReaderPrefs(checked?{originalFontStep:originalStep}:{fontStep:originalStep,originalFontStep:null})}/>}
    {section.hasTranslation&&(!both||prefs.originalFontStep!=null)&&<StepControl label="Translation size" step={prefs.fontStep}
      onChange={fontStep=>updateReaderPrefs({fontStep})}/>}
    <Choice label="Theme" value={prefs.theme} options={themeOptions}
      onChange={theme=>updateReaderPrefs({theme})}/>
  </div>;
}

function CoverageSwatches({lane,prefs}:{lane:CoverageLane;prefs:ReaderCoveragePrefs}){
  const heading=lane==="commentary"?"Commentary color":"Translation color";
  const selected=lane==="commentary"?prefs.commentaryColor:prefs.translationColor;
  return <div role="group" aria-label={heading} className="mb-3">
    <div className="flex items-center justify-between gap-2">
      <p className="text-xs text-fg-secondary">{heading} · {selected==="default"?COVERAGE_LABELS[resolveCoverageColor(lane,selected)]:COVERAGE_LABELS[selected]}</p>
      <button type="button" aria-label={heading+": Default"} aria-pressed={selected==="default"}
        onClick={()=>updateReaderPrefs({coverage:chooseCoverageColor(prefs,lane,"default")})}
        className={`min-h-11 rounded-full px-3 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-focus-ring ${selected==="default"?"bg-md-secondary-container text-md-on-secondary-container":"text-md-primary hover:bg-md-surface-high"}`}>Default</button>
    </div>
    <div className="flex min-w-0 flex-wrap items-center gap-1">
      {COVERAGE_COLORS.map(color=><button key={color} type="button" aria-label={heading+": "+COVERAGE_LABELS[color]} aria-pressed={selected===color}
        title={COVERAGE_LABELS[color]} onClick={()=>updateReaderPrefs({coverage:chooseCoverageColor(prefs,lane,color)})}
        className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">
        <span data-coverage-color={color} className={`dx-coverage-swatch grid size-6 place-items-center rounded-full ${selected===color?"ring-2 ring-focus-ring ring-offset-2 ring-offset-md-dialog":""}`} aria-hidden="true"/>
      </button>)}
    </div>
  </div>;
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
      <input
        type="range"
        min={0}
        max={FONT_STEP_LABELS.length - 1}
        step={1}
        value={step}
        aria-labelledby={labelId}
        aria-valuetext={FONT_STEP_LABELS[step]}
        className="h-11 w-full cursor-pointer accent-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        onChange={(event) => onChange(Number(event.currentTarget.value) as FontStep)}
      />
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
      <span data-reader-switch-track aria-hidden="true"
        className={`relative h-7 w-12 shrink-0 rounded-full border-2 ${checked ? "border-md-primary bg-md-primary" : "border-border-control bg-surface"}`}>
        <span data-reader-switch-thumb
          className={`absolute top-0.5 grid size-5 place-items-center rounded-full ${checked ? "end-0.5 bg-md-on-primary text-md-primary" : "start-0.5 bg-fg-secondary text-surface"}`}>
          {checked ? <Check className="size-3.5" strokeWidth={2.5} /> : <Minus className="size-3.5" strokeWidth={2.5} />}
        </span>
      </span>
    </button>
  );
}

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<[T, string, typeof Sun?]>;
  onChange: (value: T) => void;
}) {
  const labelId = useId();
  return (
    <div className="mb-4" role="group" aria-labelledby={labelId}>
      <div className="mb-2">
        <span id={labelId} className="text-sm font-medium">
          {label}
        </span>
      </div>
      <div className="inline-flex max-w-full flex-wrap gap-1 rounded-3xl bg-surface-elevated p-1">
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
