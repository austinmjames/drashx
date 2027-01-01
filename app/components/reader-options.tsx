"use client";

import Link from "next/link";
import { BookOpen, Columns2, Monitor, Moon, Rows2, SlidersHorizontal, Sun, X } from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { actionButtonClass } from "./action-button";
import { restoreHeaderControlFocus } from "./mobile-header-actions";
import { ModalDialog } from "./modal-dialog";
import { Segmented, type SegmentedOption } from "./segmented";
import { readerLocation } from "@/lib/reader-navigation";
import { createPortal } from "react-dom";
import type { ReaderChapter } from "@/lib/reader-types";
import {OriginalSourceSelector,originalDefaultTitle,useOriginalSource} from "./public-original-source";
import { PublicTranslationSelector, usePublicTranslation } from "@/app/components/public-translation-choice";
import { isTranslationSlug, type PublicTranslationChoice } from "@/lib/public-translation-choice";
import { chapterDisplayOptions,useSectionDisplayOptions, type ChapterDisplayOptions,type SectionDisplayOptions } from "@/app/components/reader-display-options";
import { availableRanking } from "@/lib/text-ranking";
import { RankingStatus } from "./text-ranking";
import { useOverlayScroll } from "@/app/components/use-overlay-scroll";
import {setInterlinear,useInterlinear} from "@/app/components/use-interlinear";
import { Switch } from "@/app/components/switch";
import { Carousel } from "@/app/components/carousel";
import {ReaderProjectBaseSelector} from "./reader-project-base";
import { useReaderPrefs } from "@/app/components/use-reader-prefs";
import { COVERAGE_GROUPS,COVERAGE_LABELS,chooseCoverageColor,resolveCoverageColor,type CoverageLane,type ReaderCoveragePrefs } from "@/lib/reader-coverage";
import {readerTranslationBadge} from "@/lib/reader-translation-label";
import { FONT_STEP_LABELS, updateReaderPrefs, type FontStep, type ThemePreference } from "@/lib/reader-prefs";

const themeOptions: SegmentedOption<ThemePreference>[] = [
  { value: "light", label: "Light", icon: Sun }, { value: "sepia", label: "Sepia", icon: BookOpen }, { value: "dark", label: "Dark", icon: Moon }, { value: "system", label: "System", icon: Monitor },
];

const control = actionButtonClass("quiet",true);

/** Too narrow for a popover, or too short: a phone on its side. */
const SHEET = "(max-width: 767px), (max-height: 540px)";

function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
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

export function ReaderPaneOptions({chapter,project}: {chapter: ReaderChapter; project?: string}) {
  return <ReaderOptions chapter={chapterDisplayOptions(chapter)} project={project} inline />;
}

function ReaderOptions({ chapter, project,section,inline=false }: { project?: string; chapter: ChapterDisplayOptions | null;section?:SectionDisplayOptions;inline?:boolean }) {
  const phone = useMedia(SHEET);
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null), bodyRef = useRef<HTMLDivElement>(null), titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const panelId = `${titleId}-options`;

  function close() {
    setOpen(false);
  }

  // A phone uses the shared sheet, which handles focus, Escape and the scrim. This only holds the page still behind it.
  useEffect(() => {
    if (!open || !phone) return;
    const returnTo = triggerRef.current, previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; restoreHeaderControlFocus(returnTo); };
  }, [open, phone]);

  useEffect(() => {
    if (!open || phone) return;
    const returnTo = triggerRef.current, root = panelRef.current;
    titleRef.current?.focus({ preventScroll: true });
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== "Tab" || !root) return;
      const items = [...root.querySelectorAll<HTMLElement>("button:not([disabled]), [href], input:not([disabled]), select:not([disabled])")]
        .filter(element => element.tabIndex !== -1 && element.getClientRects().length > 0);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === titleRef.current)) {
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
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
      restoreHeaderControlFocus(returnTo);
    };
  }, [open, phone]);

  useOverlayScroll(bodyRef, open && !phone);

  const [ranking]=usePublicTranslation(chapter?.slug??"",project);
  const comparison=availableRanking(ranking,chapter?.publicTranslationChoices)[0];
  const activeIdentity=chapter?(chapter.activeTranslation??{title:chapter.translationTitle}):undefined;
  const badge=activeIdentity?readerTranslationBadge(!project&&comparison&&comparison.kind!=="source-edition"?{title:comparison.title,slug:comparison.slug}:activeIdentity,!!(project&&chapter?.activeTranslation?.custom)):undefined;
  const badgeId=badge?titleId+"-translation":undefined;
  const badgeDescription=badge?(project&&comparison?"Working edition: "+badge.title+"; comparison: "+comparison.title:(!project&&comparison?"Selected edition: "+badge.title+"; default text where unavailable":"Active translation: "+badge.title)):undefined;
  const fields = section ? <SectionReaderOptionsFields section={section} /> : <>{badgeDescription&&<p className="mb-3 text-xs text-fg-secondary wrap-anywhere" dir="auto">{badgeDescription}</p>}<ReaderOptionsFields chapter={chapter} project={project} /></>;

  return (
    <div className="relative" data-reader-options>
      <button
        ref={triggerRef}
        data-mobile-header-direct={inline ? undefined : true}
        type="button"
        className={badge?actionButtonClass("quiet")+" min-w-11 max-w-[8.5rem] gap-1.5 px-2":control}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-haspopup="dialog"
        aria-label="Reader options"
        aria-describedby={badgeId}
        title={badgeDescription?"Reader options · "+badgeDescription:"Reader options"}
        onClick={() => setOpen((current) => !current)}
      >
        {badge&&<span className="min-w-0 truncate text-xs font-medium text-fg-secondary" dir="auto" aria-hidden="true" data-reader-translation-badge>{badge.compact}</span>}
        <SlidersHorizontal className="size-5 shrink-0" aria-hidden />
      </button>
      {badgeDescription&&<span id={badgeId} className="sr-only">{badgeDescription}</span>}
      {open && phone && createPortal(
        <ModalDialog sheet title="Reader options" closeLabel="Close options" onClose={close}>
          <div id={panelId} data-reader-options>{fields}</div>
        </ModalDialog>,
        document.body,
      )}
      {open && !phone && (
        <div ref={panelRef} id={panelId} role="dialog" aria-modal="true" aria-labelledby={titleId} data-reader-options
          className="absolute end-0 z-40 mt-2 flex max-h-[min(40rem,calc(100dvh-12.5rem))] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl bg-md-dialog text-fg-primary shadow-lg ring-1 ring-border-subtle">
          <div className="flex shrink-0 items-center gap-2 px-4 pt-2">
            <h2 ref={titleRef} id={titleId} tabIndex={-1} className="min-w-0 flex-1 text-lg font-semibold outline-none">Reader options</h2>
            <button type="button" className={`${control} -me-2`} aria-label="Close options" title="Close options" onClick={close}>
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <div ref={bodyRef} className="dx-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-2 pb-4">{fields}</div>
        </div>
      )}
    </div>
  );
}

function ReaderOptionsFields({ chapter, project }: { chapter: ChapterDisplayOptions | null; project?: string }) {
  const prefs = useReaderPrefs();
  const editionKey=!project&&chapter?.sourceEditionDiscovery&&chapter.chapterNumber?`${chapter.slug}/${chapter.chapterNumber}`:null;
  const [discovered,setDiscovered]=useState<{key:string;choices:PublicTranslationChoice[];error:boolean}|null>(null);
  useEffect(()=>{
    if(!editionKey)return;
    const abort=new AbortController();let disposed=false;
    fetch(`/api/read/${editionKey}/source-editions`,{signal:abort.signal})
      .then(async response=>{if(!response.ok)throw new Error("Unavailable");return response.json() as Promise<unknown>;})
      .then(result=>{
        if(!Array.isArray(result))throw new Error("Unexpected source editions");
        const choices:PublicTranslationChoice[]=[];
        for(const choice of result){
          if(!choice||choice.kind!=="source-edition"||!isTranslationSlug(choice.slug)||typeof choice.title!=="string"||!choice.title.trim()||
            choice.title.length>160||choice.editionHref!==`/read/${editionKey}/edition/${choice.slug}`)throw new Error("Unexpected source edition");
          if(!choices.some(item=>item.slug===choice.slug))choices.push(choice);
        }
        if(!disposed)setDiscovered({key:editionKey,choices,error:false});
      }).catch(()=>{if(!disposed&&!abort.signal.aborted)setDiscovered({key:editionKey,choices:[],error:true});});
    return ()=>{disposed=true;abort.abort();};
  },[editionKey]);
  const sourceChoices=discovered?.key===editionKey?discovered.choices:[];
  const translationChoices=[...(chapter?.publicTranslationChoices??[]),...sourceChoices.filter(choice=>!chapter?.publicTranslationChoices.some(current=>current.slug===choice.slug))];
  const interlinear=useInterlinear(project,chapter?.slug??"");
  const [sourceRanking]=useOriginalSource(chapter?.slug??"",project);
  const alternativeSource=availableRanking(sourceRanking,chapter?.publicOriginalChoices).length>0;
  const stackOnly = useMedia(`(max-width: ${project ? 1023 : 767}px)`);
  const originalStep = prefs.originalFontStep ?? prefs.fontStep;
  return (
    <div>
      <div className="mb-4"><Segmented
        label="Languages"
        value={prefs.show}
        options={[
          { value: "both", label: "Both" },
          { value: "original", label: chapter?.hasHebrew&&!alternativeSource ? "Hebrew" : "Original" },
          { value: "translation", label: "English" },
        ]}
        onChange={(show) => updateReaderPrefs({ show })}
      /></div>

      {prefs.show === "both" && !stackOnly && (
        <div className="mb-4"><Segmented
          label="Layout"
          value={prefs.layout}
          options={[
            { value: "side", label: "Side by side", icon: Columns2 },
            { value: "stacked", label: "Stacked", icon: Rows2 },
          ]}
          onChange={(layout) => updateReaderPrefs({ layout })}
        /></div>
      )}

      {chapter&&chapter.publicOriginalChoices.length>0&&prefs.show!=="translation"&&<OriginalSourceSelector book={chapter.slug} project={project} choices={chapter.publicOriginalChoices} defaultTitle={originalDefaultTitle(chapter.originalDirection)}/>}
      {project&&chapter&&<ReaderProjectBaseSelector project={project}/>}
      {chapter && (translationChoices.length ? (
        <PublicTranslationSelector project={project} book={chapter.slug} defaultTitle={chapter.translationTitle}
          choices={translationChoices}
          onChoose={edition => { if (edition && prefs.show === "original") updateReaderPrefs({ show: "both" }); }} />
      ) : null)}
      {chapter&&<RankingStatus book={chapter.slug} project={project}/>}
      {editionKey&&discovered?.key===editionKey&&discovered.error&&<p className="mb-4 text-xs text-fg-secondary" role="status">Additional editions could not be loaded. Reopen Reader options to try again.</p>}

      {chapter?.hasInterlinear&&!alternativeSource&&prefs.show!=="translation"&&<fieldset className="mb-4 min-w-0"><legend className="sr-only">Word study</legend><Switch label="Interlinear glosses" checked={interlinear} onChange={enabled=>setInterlinear(project,chapter.slug,enabled)}/><p className="text-[13px] leading-[1.5] text-fg-secondary">Dictionary glosses, not a translation. <Link prefetch={false} className="text-md-primary underline" href="/legal/attributions">Sources</Link></p></fieldset>}
      {chapter?.hasHebrew && !alternativeSource && prefs.show !== "translation" && <fieldset className="mb-4 min-w-0">
        <legend className="sr-only">Hebrew options</legend>
        <Switch label="Vowels" checked={prefs.vowels} onChange={(vowels) => updateReaderPrefs({ vowels })} />
        <Switch label="Cantillation marks" checked={prefs.cantillation} onChange={(cantillation) => updateReaderPrefs({ cantillation })} />
      </fieldset>}

      <StepControl
        label="Original size"
        step={originalStep}
        onChange={(step) =>
          updateReaderPrefs(prefs.originalFontStep == null ? { fontStep: step } : { originalFontStep: step })
        }
      />

      <Switch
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
        <Switch label="Commentary coverage" checked={prefs.coverage.showCommentary}
          onChange={showCommentary=>updateReaderPrefs({coverage:{...prefs.coverage,showCommentary}})} />
        {prefs.coverage.showCommentary&&<CoverageSwatches lane="commentary" prefs={prefs.coverage}/>}
        <Switch label="Edited translation coverage" checked={prefs.coverage.showTranslation}
          onChange={showTranslation=>updateReaderPrefs({coverage:{...prefs.coverage,showTranslation}})} />
        {prefs.coverage.showTranslation&&<CoverageSwatches lane="translation" prefs={prefs.coverage}/>}
      </fieldset>}
      <div className="mb-4"><Segmented
        label="Theme"
        value={prefs.theme}
        options={themeOptions}
        onChange={(theme) => updateReaderPrefs({ theme })}
      /></div>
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
    {both&&<Switch label="Different translation size" checked={prefs.originalFontStep!=null}
      onChange={checked=>updateReaderPrefs(checked?{originalFontStep:originalStep}:{fontStep:originalStep,originalFontStep:null})}/>}
    {section.hasTranslation&&(!both||prefs.originalFontStep!=null)&&<StepControl label="Translation size" step={prefs.fontStep}
      onChange={fontStep=>updateReaderPrefs({fontStep})}/>}
    <div className="mb-4"><Segmented label="Theme" value={prefs.theme} options={themeOptions}
      onChange={theme=>updateReaderPrefs({theme})}/></div>
  </div>;
}

function CoverageSwatches({lane,prefs}:{lane:CoverageLane;prefs:ReaderCoveragePrefs}){
  const heading=lane==="commentary"?"Commentary color":"Translation color";
  // "default" remains a readable legacy preference, represented by its actual color.
  const selected=resolveCoverageColor(lane,lane==="commentary"?prefs.commentaryColor:prefs.translationColor);
  const selectedRef=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    let frame=0,remaining=6;
    // The carousel's overflow arrows can change the track width on mount.
    // Recheck briefly while the layout settles, then leave manual scrolling alone.
    const reveal=()=>{
      const swatch=selectedRef.current,track=swatch?.parentElement;
      if(!swatch||!track)return;
      const item=swatch.getBoundingClientRect(),bounds=track.getBoundingClientRect();
      if(item.left<bounds.left)track.scrollBy({left:item.left-bounds.left,behavior:"auto"});
      else if(item.right>bounds.right)track.scrollBy({left:item.right-bounds.right,behavior:"auto"});
      if(--remaining>0)frame=requestAnimationFrame(reveal);
    };
    frame=requestAnimationFrame(reveal);
    return()=>cancelAnimationFrame(frame);
  },[selected]);
  return <div role="group" aria-label={heading} data-coverage-palette={lane} className="mb-2 min-w-0">
    <Carousel label={heading.toLowerCase()+" choices"} className="gap-1">
      {COVERAGE_GROUPS.flatMap((group,groupIndex)=>group.colors.map((color,colorIndex)=><button key={color} ref={selected===color?selectedRef:undefined} type="button"
        aria-label={heading+": "+COVERAGE_LABELS[color]} aria-pressed={selected===color} title={group.label+": "+COVERAGE_LABELS[color]} data-coverage-group={group.id}
        onClick={()=>{if(selected!==color)updateReaderPrefs({coverage:chooseCoverageColor(prefs,lane,color)});}}
        className={`relative grid size-11 shrink-0 place-items-center rounded-full hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus-ring ${groupIndex>0&&colorIndex===0?"ms-2 before:pointer-events-none before:absolute before:-start-1 before:h-6 before:w-px before:bg-border-strong":""}`}>
        <span data-coverage-color={color} className={`dx-coverage-swatch size-6 rounded-full ${selected===color?"ring-2 ring-focus-ring ring-offset-2 ring-offset-md-dialog":""}`} aria-hidden="true"/>
      </button>))}
    </Carousel>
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
        className="h-11 w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        onChange={(event) => onChange(Number(event.currentTarget.value) as FontStep)}
      />
    </div>
  );
}
