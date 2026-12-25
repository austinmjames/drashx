"use client";

import { RotateCcw } from "lucide-react";
import { useState, type CSSProperties } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { fieldClass } from "@/app/components/form-field";
import { SelectMenu } from "@/app/components/select-menu";
import { changeParagraphStyle, paragraphStyle, PARAGRAPH_KIND_NAMES, PARAGRAPH_SIZES, POINTS_PER_REM } from "@/lib/export-paragraph-styles";
import { PARAGRAPH_KINDS, type ParagraphKind, type ParagraphStylePreset } from "@/lib/paragraph-style-presets";

const points = (value: number) => String(Math.round(value * POINTS_PER_REM * 10) / 10);
/** A value saved outside the short list is still shown, never silently replaced. */
const choices = (values: readonly number[], current: string, label: (value: string) => string) => [...new Set([...values.map(String), current])].sort((a, b) => Number(a) - Number(b)).map(value => ({ value, label: label(value) }));
const ALIGNMENTS = [{ value: "start", label: "Start" }, { value: "center", label: "Center" }, { value: "end", label: "End" }, { value: "justify", label: "Justified" }] as const;
const LETTERING = [{ value: "400", label: "Regular" }, { value: "400i", label: "Italic" }, { value: "700", label: "Bold" }, { value: "700i", label: "Bold italic" }] as const;
const samples: Record<ParagraphKind, string> = {
  heading: "Why the account begins here",
  body: "The opening line sets the scene before anything else is named. Each paragraph of commentary and each article uses this style, so a second line shows how it wraps.",
  quote: "“A quoted passage uses this style, and its margins stay as they are.”",
};

/** Paragraph styles for the printed book, Word and ebook files (#163). Saved with the export settings and layout templates. */
export function ParagraphStyles({ styles, onChange }: { styles?: ParagraphStylePreset[]; onChange: (next: ParagraphStylePreset[] | undefined) => void }) {
  const [kind, setKind] = useState<ParagraphKind>("body");
  const style = paragraphStyle(styles, kind), changed = styles?.some(item => item.kind === kind);
  const change = (next: Partial<ParagraphStylePreset>) => onChange(changeParagraphStyle(styles, kind, next));
  const size = points(style.fontSizeRem), after = points(style.spaceAfterRem), indent = String(style.indentEm);
  const sample: CSSProperties = { fontSize: `${size}pt`, lineHeight: style.lineHeight, fontWeight: style.fontWeight, fontStyle: style.italic ? "italic" : "normal", textIndent: `${style.indentEm}em`, textAlign: style.align };
  return <fieldset className="grid min-w-0 gap-3 rounded-2xl border border-border-subtle p-3">
    <legend className="px-2 text-sm font-medium">Paragraph styles</legend>
    <p className="text-xs text-fg-secondary">Used in PDF, Word and EPUB. Scripture, chapter titles and footnotes keep their own look.</p>
    <div className="grid min-w-0 grid-cols-2 gap-3 2xl:grid-cols-3">
      <div className={`${fieldClass} col-span-2 2xl:col-span-3`}><span>Style</span><SelectMenu fullWidth label="Paragraph style" value={kind} options={PARAGRAPH_KINDS.map(value => ({ value, label: PARAGRAPH_KIND_NAMES[value] }))} onChange={setKind} /></div>
      <div className={fieldClass}><span>Text size</span><SelectMenu fullWidth label="Text size" value={size} options={choices(PARAGRAPH_SIZES[kind], size, value => `${value} pt`)} onChange={value => change({ fontSizeRem: Number(value) / POINTS_PER_REM })} /></div>
      <div className={fieldClass}><span>Lettering</span><SelectMenu fullWidth label="Lettering" value={`${style.fontWeight}${style.italic ? "i" : ""}` as typeof LETTERING[number]["value"]} options={LETTERING} onChange={value => change({ fontWeight: parseInt(value, 10), italic: value.endsWith("i") })} /></div>
      <div className={fieldClass}><span>Alignment</span><SelectMenu fullWidth label="Alignment" value={style.align} options={ALIGNMENTS} onChange={align => change({ align })} /></div>
      <div className={fieldClass}><span>First-line indent</span><SelectMenu fullWidth label="First-line indent" value={indent} options={choices([0, 1, 1.5, 2], indent, value => value === "0" ? "None" : `${value} em`)} onChange={value => change({ indentEm: Number(value) })} /></div>
      <div className={fieldClass}><span>Space after</span><SelectMenu fullWidth label="Space after" value={after} options={choices([0, 3, 5, 8, 12], after, value => value === "0" ? "None" : `${value} pt`)} onChange={value => change({ spaceAfterRem: Number(value) / POINTS_PER_REM })} /></div>
    </div>
    <p aria-label={`${PARAGRAPH_KIND_NAMES[kind]} sample`} className="min-w-0 rounded-xl border border-border-subtle bg-canvas p-3 wrap-anywhere" style={sample}>{samples[kind]}</p>
    {changed && <button type="button" className={`${actionButtonClass("quiet")} w-fit`} onClick={() => onChange(changeParagraphStyle(styles, kind, paragraphStyle(undefined, kind)))}><RotateCcw aria-hidden="true" className="size-4" />Reset this style</button>}
  </fieldset>;
}
