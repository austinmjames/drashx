"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useId, useState } from "react";

import type { VerseLayout } from "@/lib/project-export-options";

export type BookLayoutPreviewProps = {
  original: boolean;
  translation: boolean;
  commentary: boolean;
  front: boolean;
  back: boolean;
  appendix: boolean;
  sidenotes: boolean;
  commentaryColumns: 1 | 2;
  footnoteColumns: 1 | 2;
  verseLayout: VerseLayout;
  originalDirection?: "ltr" | "rtl";
  inlinePassages?: boolean;
};

type Language = "original" | "translation";
type Sample = "reading" | "following" | "front" | "back" | "appendix";
type Spread = "front" | "chapter" | "back";

const sampleLabels: Record<Sample, string> = {
  reading: "Chapter opening",
  following: "Chapter continues",
  front: "Front matter",
  back: "Back matter",
  appendix: "Appendix",
};

const spreadLabels: Record<Spread, string> = {
  front: "Front matter",
  chapter: "Chapter opening and continuation",
  back: "Back matter",
};

const control = "inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-border-control bg-surface text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring aria-disabled:cursor-default aria-disabled:opacity-50 aria-disabled:hover:bg-surface";

function Lines({ count, end = false }: { count: number; end?: boolean }) {
  return <div className={`grid gap-1 ${end ? "justify-items-end" : ""}`}>
    {Array.from({ length: count }, (_, index) => (
      <span key={index} className={`block h-[3px] rounded-full bg-current opacity-25 ${index === count - 1 ? "w-2/3" : "w-full"}`} />
    ))}
  </div>;
}

function Section({ label, columns = 1, count, end = false }: {
  label: string; columns?: 1 | 2; count: number; end?: boolean;
}) {
  return <div className="min-w-0">
    <div className={`mb-1 break-words text-[10px] font-medium leading-tight ${end ? "text-right" : ""}`}>{label}</div>
    <div className={`grid gap-1.5 ${columns === 2 ? "grid-cols-2" : ""}`}>
      <Lines count={count} end={end} />
      {columns === 2 && <Lines count={count} end={end} />}
    </div>
  </div>;
}

function PageSample({ sample, page, languages, parallel, config }: {
  sample: Sample; page: number; languages: Language[]; parallel: boolean;
  config: BookLayoutPreviewProps;
}) {
  const matter = sample === "front" || sample === "back" || sample === "appendix";
  const first = sample === "reading";
  const hasCommentary = !matter && config.commentary;
  const study=config.verseLayout==="study-facing"&&config.original&&config.translation;
  const hasFootnotes = !matter && (study ? languages.includes("translation") || config.commentary : config.translation || config.commentary);
  return <div className="flex min-w-0 flex-col gap-2 rounded-sm border border-border-subtle bg-surface px-2 py-2.5 text-fg-secondary shadow-sm sm:gap-3 sm:px-3 sm:py-3.5">
    <div className="min-w-0 break-words border-b border-border-subtle pb-1 text-[10px] font-semibold leading-tight text-fg-primary">
      {sampleLabels[sample]}
    </div>
    {matter ? (
      <div className="grid flex-1 content-start gap-3 pt-1">
        <Lines count={3} /><Lines count={4} /><Lines count={2} />
      </div>
    ) : (
      <>
        {config.inlinePassages ? <div className="grid min-w-0 gap-2">
          {[1,2].map(number=><div key={number} className="grid min-w-0 gap-1">
            <div className="grid min-w-0 gap-1 border-y border-fg-secondary py-1.5">
              <span className="text-[10px] font-semibold leading-tight"><span className="me-1 text-base leading-none">“</span>Passage {number}</span>
              {languages.map(language=><Lines key={language} count={2} end={language==="original"&&config.originalDirection==="rtl"}/>)}
            </div>
            <Section label="Commentary" columns={config.commentaryColumns} count={3}/>
          </div>)}
        </div>:<>
        {languages.length > 0 && <div className={`grid min-w-0 gap-2 ${parallel ? "grid-cols-2" : ""}`}>
          {languages.map(language => <Section key={language}
            label={language === "original" ? "Original" : "Translation"}
            count={first ? 2 : 3} end={language === "original" && config.originalDirection === "rtl"}/>)}
        </div>}
        {hasCommentary && (
          <div className="grid min-w-0 gap-2">
            <Section label="Commentary" columns={config.commentaryColumns} count={3} />
            {config.sidenotes && <div className="rounded-sm border border-border-subtle bg-md-surface-container p-1.5">
              <Section label="Sidenote" columns={config.commentaryColumns} count={2}/>
            </div>}
          </div>
        )}
        </>}
        {hasFootnotes && <div className="mt-auto border-t border-border-subtle pt-1.5">
          <Section label="Footnotes" columns={config.footnoteColumns} count={2} />
        </div>}
      </>
    )}
    <span className={`text-[10px] tabular-nums ${hasFootnotes ? "" : "mt-auto"} ${page % 2 ? "text-left" : "text-right"}`}>{page}</span>
  </div>;
}

export function BookLayoutPreview(props: BookLayoutPreviewProps) {
  const title = useId();
  const description = useId();
  const [selectedSpread, setSelectedSpread] = useState<Spread>("chapter");
  const spreads: Spread[] = [...(props.front ? ["front" as const] : []), "chapter", ...(props.back ? ["back" as const] : [])];
  const selectedIndex = spreads.indexOf(selectedSpread);
  const index = selectedIndex === -1 ? spreads.indexOf("chapter") : selectedIndex;
  const spread = spreads[index];
  if (selectedIndex === -1) setSelectedSpread("chapter");

  const both = props.original && props.translation;
  const study=both&&props.verseLayout==="study-facing";
  const facing = both && (study || props.verseLayout === "original-left" || props.verseLayout === "translation-left");
  const parallel = both && props.verseLayout === "parallel";
  const languages: Language[] = [...(props.original ? ["original" as const] : []), ...(props.translation ? ["translation" as const] : [])];
  const leftLanguage = study||props.verseLayout === "translation-left" ? "translation" : "original";
  const rightLanguage = leftLanguage === "original" ? "translation" : "original";
  const leftPage = study && spread==="chapter" ? index*2+2 : index*2+1;
  const rightPage = leftPage + 1;
  const leftSample = spread === "chapter" ? "reading" : spread;
  const rightSample = spread === "chapter" ? "following" : spread === "back" && props.appendix ? "appendix" : spread;

  function turn(direction: -1 | 1) {
    const target = spreads[index + direction];
    if (target) setSelectedSpread(target);
  }

  const placement = props.inlinePassages ? "Only passages with commentary. Ruled inline quotations alternate with their commentary." : study ? "Flowing translation on the left, original on the right. Commentary continues across both pages." : facing
    ? (leftLanguage === "original" ? "Original on the left page; translation on the right." : "Translation on the left page; original on the right.")
    : parallel ? "Original and translation side by side on each page."
    : both ? "Original above the translation on each page."
    : props.original ? "Original language, no translation." : props.translation ? "Translation, no original language." : "Scripture text is turned off.";

  return <figure aria-labelledby={title} aria-describedby={description} className="grid min-w-0 gap-2 rounded-xl border border-border-subtle bg-md-surface-container p-3 sm:p-4">
    <figcaption id={title} className="text-sm font-semibold">Book layout preview</figcaption>
    <p id={description} className="text-xs text-fg-secondary">
      Illustrative only. Build a PDF to preview your actual pages.
    </p>
    <div dir="ltr" className="mx-auto grid w-full max-w-md grid-cols-2 items-stretch gap-1 rounded-xl bg-canvas p-2 sm:gap-2 sm:p-3"
      aria-hidden="true">
      <PageSample config={props} sample={leftSample} page={leftPage} languages={facing ? [leftLanguage] : languages} parallel={parallel} />
      <PageSample config={props} sample={rightSample} page={rightPage} languages={facing ? [rightLanguage] : languages} parallel={parallel} />
    </div>
    <div className="flex items-center justify-center gap-2" role="group" aria-label="Preview pages">
      <button type="button" aria-label="Previous spread" aria-disabled={index === 0} className={control}
        onClick={() => turn(-1)}>
        <ChevronLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
      </button>
      <p role="status" className="min-w-0 flex-1 text-center text-xs leading-snug text-fg-secondary">
        <span className="block font-semibold text-fg-primary">{spreadLabels[spread]} · pages {leftPage}–{rightPage}</span>
        {spread === "chapter" && <span className="mt-0.5 block">{placement}</span>}
        {spread === "back" && props.appendix && <span className="sr-only"> Includes an appendix example.</span>}
      </p>
      <button type="button" aria-label="Next spread" aria-disabled={index === spreads.length - 1} className={control}
        onClick={() => turn(1)}>
        <ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180" />
      </button>
    </div>
  </figure>;
}
