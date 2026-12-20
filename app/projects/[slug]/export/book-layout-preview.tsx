"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useId, useState } from "react";

type VerseLayout = "stacked" | "parallel" | "original-left" | "translation-left";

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
};

type Language = "original" | "translation";
type Sample = "reading" | "following" | "closing" | "front" | "back" | "appendix";

const sampleLabels: Record<Sample, string> = {
  reading: "Chapter opening",
  following: "Chapter continues",
  closing: "Chapter ending",
  front: "Front matter",
  back: "Back matter",
  appendix: "Appendix",
};

const spreadLabels = ["Reading spread", "More examples", "Closing examples"] as const;

const control = "inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-border-control bg-surface text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-surface";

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

function PageSample({ sample, languages, parallel, notes, config }: {
  sample: Sample; languages: Language[]; parallel: boolean;
  notes: boolean; config: BookLayoutPreviewProps;
}) {
  const matter = sample === "front" || sample === "back" || sample === "appendix";
  const first = sample === "reading";
  const hasCommentary = !matter && notes && config.commentary;
  const hasFootnotes = !matter && notes && (config.translation || config.commentary);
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
        {hasFootnotes && <div className="mt-auto border-t border-border-subtle pt-1.5">
          <Section label="Footnotes" columns={config.footnoteColumns} count={2} />
        </div>}
      </>
    )}
  </div>;
}

export function BookLayoutPreview(props: BookLayoutPreviewProps) {
  const title = useId();
  const description = useId();
  const [spread, setSpread] = useState(0);
  const both = props.original && props.translation;
  const facing = both && (props.verseLayout === "original-left" || props.verseLayout === "translation-left");
  const parallel = both && props.verseLayout === "parallel";
  const languages: Language[] = [...(props.original ? ["original" as const] : []), ...(props.translation ? ["translation" as const] : [])];
  const leftLanguage = props.verseLayout === "translation-left" ? "translation" : "original";
  const rightLanguage = leftLanguage === "original" ? "translation" : "original";

  function renderSpread() {
    if (spread === 0 && facing) return <>
      <PageSample config={props} sample="reading" languages={[leftLanguage]} parallel={false} notes={leftLanguage === "translation"} />
      <PageSample config={props} sample="reading" languages={[rightLanguage]} parallel={false} notes={rightLanguage === "translation"} />
    </>;
    const left: Sample = spread === 0 ? "reading" : spread === 1 && props.front ? "front" : spread === 2 && props.appendix ? "appendix" : "following";
    const right: Sample = spread === 2 && props.back ? "back" : spread === 2 ? "closing" : "following";
    return <>
      <PageSample config={props} sample={left} languages={facing ? [leftLanguage] : languages} parallel={parallel} notes={!facing || leftLanguage === "translation"} />
      <PageSample config={props} sample={right} languages={facing ? [rightLanguage] : languages} parallel={parallel} notes={!facing || rightLanguage === "translation"} />
    </>;
  }

  const placement = facing
    ? (leftLanguage === "original" ? "Original on the left page; translation on the right." : "Translation on the left page; original on the right.")
    : parallel ? "Original and translation side by side on each page."
    : both ? "Original above the translation on each page."
    : props.original ? "Original language, no translation." : props.translation ? "Translation, no original language." : "Scripture text is turned off.";

  return <figure aria-labelledby={title} aria-describedby={description} className="grid min-w-0 gap-2 rounded-xl border border-border-subtle bg-md-surface-container p-3 sm:p-4">
    <figcaption id={title} className="text-sm font-semibold">Book layout preview</figcaption>
    <p id={description} className="text-xs text-fg-secondary">
      Illustrative only. Build a PDF to preview your actual pages.
    </p>
    <div className="mx-auto grid w-full max-w-md grid-cols-2 items-stretch gap-1 rounded-xl bg-canvas p-2 sm:gap-2 sm:p-3"
      aria-hidden="true">
      {renderSpread()}
    </div>
    <div className="flex items-center justify-center gap-2" role="group" aria-label="Preview pages">
      <button type="button" aria-label="Previous spread" aria-disabled={spread === 0} className={control}
        onClick={() => setSpread(value => Math.max(0, value - 1))}>
        <ChevronLeft aria-hidden="true" className="size-4" />
      </button>
      <p role="status" className="min-w-0 flex-1 text-center text-xs leading-snug text-fg-secondary">
        <span className="block font-semibold text-fg-primary">{spreadLabels[spread]} · {spread + 1} of 3</span>
        <span className="mt-0.5 block">{placement}</span>
        <span className="sr-only">{spread === 1 && props.front ? "Front matter example." : ""}
          {spread === 2 && props.appendix ? " Appendix example." : ""}{spread === 2 && props.back ? " Back matter example." : ""}</span>
      </p>
      <button type="button" aria-label="Next spread" aria-disabled={spread === 2} className={control}
        onClick={() => setSpread(value => Math.min(2, value + 1))}>
        <ChevronRight aria-hidden="true" className="size-4" />
      </button>
    </div>
  </figure>;
}
