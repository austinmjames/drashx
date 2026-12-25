// Paragraph styles for exported books (#163). They change how headings, commentary and article text,
// and quotes look in the PDF, Word and EPUB files. Scripture, chapter titles and footnotes never change.
// Only kinds someone has changed are stored, so an export without styles is exactly what it was before.
import { PARAGRAPH_KINDS, validateParagraphStyleSet, type ParagraphKind, type ParagraphStylePreset } from "./paragraph-style-presets";

export const PARAGRAPH_KIND_NAMES: Record<ParagraphKind, string> = { heading: "Headings", body: "Commentary and articles", quote: "Quotes" };
// One rem is 12 points, as on screen.
export const POINTS_PER_REM = 12;
const BODY_POINTS = 10.5, LINE = 14.5 / 10.5;
const base = { isDefault: true, lineHeight: LINE, letterSpacingEm: 0, indentEm: 0, spaceBeforeRem: 0, spaceAfterRem: 5 / 12, align: "start", italic: false } as const;
/** How each kind prints today. The editor starts from these. */
export const DEFAULT_PARAGRAPH_STYLES: Record<ParagraphKind, ParagraphStylePreset> = {
  heading: { ...base, id: "heading", kind: "heading", fontSizeRem: 1, fontWeight: 700 },
  body: { ...base, id: "body", kind: "body", fontSizeRem: BODY_POINTS / POINTS_PER_REM, fontWeight: 400 },
  quote: { ...base, id: "quote", kind: "quote", fontSizeRem: BODY_POINTS / POINTS_PER_REM, fontWeight: 400 },
};
export const PARAGRAPH_SIZES: Record<ParagraphKind, readonly number[]> = { heading: [10.5, 11, 12, 13, 14, 16, 18, 20], body: [9, 9.5, 10, 10.5, 11, 11.5, 12, 13], quote: [9, 9.5, 10, 10.5, 11, 11.5, 12, 13] };

const same = (a: ParagraphStylePreset, b: ParagraphStylePreset) => (Object.keys(b) as (keyof ParagraphStylePreset)[]).every(key => a[key] === b[key]);
/** null means the stored value is not usable. Kinds that match the default are left out. */
export function parseParagraphStyles(value: unknown): ParagraphStylePreset[] | null {
  if (!Array.isArray(value) || value.length > PARAGRAPH_KINDS.length) return null;
  const { presets, issues } = validateParagraphStyleSet(value);
  // The file formats need one style per kind, its own id, a real embedded weight and no color.
  if (issues.some(issue => issue.code !== "missing-default") || presets.some(p => p.id !== p.kind || !p.isDefault || p.colorToken || (p.fontWeight !== 400 && p.fontWeight !== 700))) return null;
  return presets.filter(preset => !same(preset, DEFAULT_PARAGRAPH_STYLES[preset.kind])).sort((a, b) => PARAGRAPH_KINDS.indexOf(a.kind) - PARAGRAPH_KINDS.indexOf(b.kind));
}
export const paragraphStyle = (styles: readonly ParagraphStylePreset[] | undefined, kind: ParagraphKind) => styles?.find(style => style.kind === kind) ?? DEFAULT_PARAGRAPH_STYLES[kind];
export function changeParagraphStyle(styles: readonly ParagraphStylePreset[] | undefined, kind: ParagraphKind, change: Partial<ParagraphStylePreset>): ParagraphStylePreset[] | undefined {
  const next = parseParagraphStyles([...(styles ?? []).filter(style => style.kind !== kind), { ...paragraphStyle(styles, kind), ...change }]);
  return next?.length ? next : undefined;
}

const round = (value: number) => String(Math.round(value * 1000) / 1000);
/** Points for paper. Ems for ebooks, so the reader's own text size still works. */
export function paragraphDeclarations(style: ParagraphStylePreset, unit: "pt" | "em"): string {
  const points = style.fontSizeRem * POINTS_PER_REM;
  const length = (value: number) => unit === "pt" ? `${round(value)}pt` : `${round(value / points)}em`;
  return `font-size:${unit === "pt" ? `${round(points)}pt` : `${round(points / BODY_POINTS)}em`};line-height:${unit === "pt" ? `${round(points * style.lineHeight)}pt` : round(style.lineHeight)};font-weight:${style.fontWeight};font-style:${style.italic ? "italic" : "normal"};letter-spacing:${round(style.letterSpacingEm)}em;text-indent:${round(style.indentEm)}em;margin-top:${length(style.spaceBeforeRem * POINTS_PER_REM)};margin-bottom:${length(style.spaceAfterRem * POINTS_PER_REM)};text-align:${style.align}`;
}
export function paragraphStyleCss(styles: readonly ParagraphStylePreset[] | undefined, unit: "pt" | "em"): string {
  if (!styles?.length) return "";
  const has = (kind: ParagraphKind) => styles.some(style => style.kind === kind), css = (kind: ParagraphKind) => paragraphDeclarations(paragraphStyle(styles, kind), unit);
  return [
    has("heading") ? `h2,h2.article-section-title,h3,h4{${css("heading")}}` : "",
    // List items keep their marker aligned, and quotes keep their own look.
    has("body") ? `.prose{${css("body")}}li .prose{text-indent:0}` : "",
    has("body") || has("quote") ? `blockquote .prose{${css("quote")}}` : "",
  ].filter(Boolean).join("\n");
}
/** Word paragraph and run properties. In right-to-left paragraphs Word reads "left" as the start edge. */
export function wordParagraphStyle(style: ParagraphStylePreset): { paragraph: string; run: string } {
  const points = style.fontSizeRem * POINTS_PER_REM, twips = (value: number) => Math.round(value * 20), half = Math.round(points * 2);
  const align = { start: "left", center: "center", end: "right", justify: "both" }[style.align];
  const toggle = (tag: string, on: boolean) => `<w:${tag}${on ? "" : ' w:val="0"'}/><w:${tag}Cs${on ? "" : ' w:val="0"'}/>`;
  return {
    paragraph: `<w:spacing w:before="${twips(style.spaceBeforeRem * POINTS_PER_REM)}" w:after="${twips(style.spaceAfterRem * POINTS_PER_REM)}" w:line="${Math.round(style.lineHeight * 210)}" w:lineRule="auto"/>{indent}<w:jc w:val="${align}"/>`
      .replace("{indent}", `<w:ind${style.kind === "quote" ? ' w:left="480" w:right="480"' : ""} w:firstLine="${twips(style.indentEm * points)}"/>`),
    run: `${toggle("b", style.fontWeight === 700)}${toggle("i", style.italic)}<w:spacing w:val="${twips(style.letterSpacingEm * points)}"/><w:sz w:val="${half}"/><w:szCs w:val="${half}"/>`,
  };
}
