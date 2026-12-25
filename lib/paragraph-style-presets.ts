// Claude (#163): first slice of custom paragraph styles, a pure validator for presentation-only
// paragraph style presets (heading, body, quote). It changes no editor, CSS token, exporter or
// saved prose: a preset only describes how a paragraph looks, never what it says.
//
// Safety rules: every number is bounded and finite; alignment is logical (start, end, center,
// justify), never left or right, so right-to-left text lays out correctly; colors are a CSS
// custom-property *name* checked by shape (never a raw color, URL, `var()` or expression); and
// `describeParagraphStyle` returns the paragraph text as the very same string, untouched.

export type ParagraphKind = "heading" | "body" | "quote";
export type ParagraphAlign = "start" | "center" | "end" | "justify";

export type ParagraphStylePreset = {
  id: string;
  kind: ParagraphKind;
  // Exactly one preset per kind is the default of the set.
  isDefault: boolean;
  fontSizeRem: number;
  lineHeight: number;
  fontWeight: number;
  letterSpacingEm: number;
  indentEm: number;
  spaceBeforeRem: number;
  spaceAfterRem: number;
  align: ParagraphAlign;
  italic: boolean;
  // Name of an existing design token such as "--color-fg-secondary". Optional.
  colorToken?: string;
};

export type StyleField = keyof ParagraphStylePreset | "set";
export type StyleIssueCode =
  | "invalid-preset" | "invalid-id" | "invalid-kind" | "invalid-number" | "out-of-range" | "invalid-weight" | "invalid-align"
  | "invalid-boolean" | "invalid-token" | "unknown-token" | "duplicate-id" | "missing-default" | "multiple-defaults" | "too-many-presets";
export type StyleIssue = { index: number; code: StyleIssueCode; field?: StyleField; kind?: ParagraphKind };
export type StyleSetResult = { presets: ParagraphStylePreset[]; issues: StyleIssue[] };

export const PARAGRAPH_KINDS: readonly ParagraphKind[] = ["heading", "body", "quote"];
export const PARAGRAPH_ALIGNS: readonly ParagraphAlign[] = ["start", "center", "end", "justify"];
export const MAX_STYLE_PRESETS = 200;

// Inclusive bounds. `required` fields have no default and must be supplied.
export const STYLE_BOUNDS = {
  fontSizeRem: { min: 0.75, max: 3, required: true, fallback: 0 },
  lineHeight: { min: 1, max: 2.5, required: true, fallback: 0 },
  letterSpacingEm: { min: -0.05, max: 0.2, required: false, fallback: 0 },
  indentEm: { min: 0, max: 4, required: false, fallback: 0 },
  spaceBeforeRem: { min: 0, max: 4, required: false, fallback: 0 },
  spaceAfterRem: { min: 0, max: 4, required: false, fallback: 0 },
} as const;
type NumericField = keyof typeof STYLE_BOUNDS;
const NUMERIC_FIELDS = Object.keys(STYLE_BOUNDS) as NumericField[];

const ID_SLUG = /^[a-z0-9][a-z0-9-]{0,47}$/u;
// A CSS custom property name: two hyphens then lowercase letters, digits and single hyphens.
const TOKEN_NAME = /^--[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u;
const MAX_TOKEN_LENGTH = 64;

export function validateParagraphStyleSet(input: unknown, options: { knownTokens?: ReadonlySet<string> } = {}): StyleSetResult {
  const issues: StyleIssue[] = [];
  const presets: ParagraphStylePreset[] = [];
  if (!Array.isArray(input)) return { presets, issues: [{ index: -1, code: "invalid-preset", field: "set" }] };
  const seen = new Set<string>();

  input.forEach((raw, index) => {
    if (index >= MAX_STYLE_PRESETS) { if (index === MAX_STYLE_PRESETS) issues.push({ index, code: "too-many-presets" }); return; }
    const before = issues.length;
    const bad = (code: StyleIssueCode, field?: StyleField) => { issues.push(field ? { index, code, field } : { index, code }); };
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) { bad("invalid-preset"); return; }
    const r = raw as Record<string, unknown>;

    const id = typeof r.id === "string" && ID_SLUG.test(r.id) ? r.id : null;
    if (!id) bad("invalid-id", "id");
    const kind = typeof r.kind === "string" && (PARAGRAPH_KINDS as readonly string[]).includes(r.kind) ? (r.kind as ParagraphKind) : null;
    if (!kind) bad("invalid-kind", "kind");
    if (typeof r.isDefault !== "boolean") bad("invalid-boolean", "isDefault");

    const numbers = {} as Record<NumericField, number>;
    for (const field of NUMERIC_FIELDS) {
      const spec = STYLE_BOUNDS[field];
      const value = r[field];
      if (value === undefined || value === null) {
        if (spec.required) bad("invalid-number", field); else numbers[field] = spec.fallback;
        continue;
      }
      if (typeof value !== "number" || !Number.isFinite(value)) { bad("invalid-number", field); continue; }
      if (value < spec.min || value > spec.max) { bad("out-of-range", field); continue; }
      numbers[field] = value;
    }

    const weight = r.fontWeight;
    if (typeof weight !== "number" || weight < 100 || weight > 900 || weight % 100 !== 0) bad("invalid-weight", "fontWeight");

    const align = r.align === undefined || r.align === null ? "start" : r.align;
    if (typeof align !== "string" || !(PARAGRAPH_ALIGNS as readonly string[]).includes(align)) bad("invalid-align", "align");

    const italic = r.italic === undefined || r.italic === null ? false : r.italic;
    if (typeof italic !== "boolean") bad("invalid-boolean", "italic");

    let colorToken: string | undefined;
    if (r.colorToken !== undefined && r.colorToken !== null) {
      if (typeof r.colorToken !== "string" || r.colorToken.length > MAX_TOKEN_LENGTH || !TOKEN_NAME.test(r.colorToken)) bad("invalid-token", "colorToken");
      else if (options.knownTokens && !options.knownTokens.has(r.colorToken)) bad("unknown-token", "colorToken");
      else colorToken = r.colorToken;
    }

    if (id && seen.has(id)) bad("duplicate-id", "id");
    if (issues.length > before) return;

    seen.add(id!);
    presets.push({
      id: id!, kind: kind!, isDefault: r.isDefault as boolean,
      fontSizeRem: numbers.fontSizeRem, lineHeight: numbers.lineHeight, fontWeight: weight as number,
      letterSpacingEm: numbers.letterSpacingEm, indentEm: numbers.indentEm, spaceBeforeRem: numbers.spaceBeforeRem, spaceAfterRem: numbers.spaceAfterRem,
      align: align as ParagraphAlign, italic: italic as boolean, ...(colorToken ? { colorToken } : {}),
    });
  });

  // Each kind needs exactly one default among the presets that passed.
  for (const kind of PARAGRAPH_KINDS) {
    const defaults = presets.filter(p => p.kind === kind && p.isDefault).length;
    if (defaults === 0) issues.push({ index: -1, code: "missing-default", field: "isDefault", kind });
    else if (defaults > 1) issues.push({ index: -1, code: "multiple-defaults", field: "isDefault", kind });
  }
  return { presets, issues };
}

const num = (value: number) => String(Math.round(value * 1000) / 1000);

// The CSS declarations a preset stands for, built only from validated numbers, fixed words and
// the shape-checked token name. `text` comes back as the same string: styling never edits prose.
export function describeParagraphStyle(preset: ParagraphStylePreset, text: string): { declarations: Record<string, string>; text: string } {
  const declarations: Record<string, string> = {
    "font-size": `${num(preset.fontSizeRem)}rem`,
    "line-height": num(preset.lineHeight),
    "font-weight": String(preset.fontWeight),
    "font-style": preset.italic ? "italic" : "normal",
    "letter-spacing": `${num(preset.letterSpacingEm)}em`,
    "text-indent": `${num(preset.indentEm)}em`,
    "margin-block-start": `${num(preset.spaceBeforeRem)}rem`,
    "margin-block-end": `${num(preset.spaceAfterRem)}rem`,
    "text-align": preset.align,
    ...(preset.colorToken ? { color: `var(${preset.colorToken})` } : {}),
  };
  return { declarations, text };
}
