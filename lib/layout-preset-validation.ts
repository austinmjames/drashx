// Claude (#199): first slice of custom book layout templates, a pure preset validator.
//
// Validates a *proposed* hardcover layout preset. It does not render, persist, ship new
// templates or touch the PDF composer or its defaults. It reuses the existing KDP hardcover
// constants in `lib/print.ts` instead of restating them. Issues are structured codes plus a
// field name; no submitted value or text is ever echoed back.

import { KDP_HARDCOVER_OUTSIDE_IN, KDP_HARDCOVER_TRIMS, kdpHardcoverGutterIn, type HardcoverMarginPreset } from "./print";

export type LayoutPresetProposal = {
  // Machine name for the preset, a lowercase ASCII slug.
  id: string;
  // Named print settings: which fixed KDP hardcover trim and which margin family.
  trimIndex: number;
  marginPreset: HardcoverMarginPreset;
  widthIn: number;
  heightIn: number;
  bleedIn: number;
  topIn: number;
  bottomIn: number;
  outsideIn: number;
  gutterIn: number;
};

export type LayoutIssueCode =
  | "invalid-preset" | "invalid-id" | "not-finite" | "unknown-trim" | "unknown-margin-preset"
  | "trim-mismatch" | "bleed-unsupported" | "margin-too-small" | "gutter-too-small" | "text-area-too-small";
export type LayoutIssue = { code: LayoutIssueCode; field?: keyof LayoutPresetProposal };
export type LayoutValidation = { ok: boolean; issues: LayoutIssue[]; textAreaIn: { width: number; height: number } | null };

// Smallest text block still worth printing on a hardcover page.
export const MIN_TEXT_WIDTH_IN = 3;
export const MIN_TEXT_HEIGHT_IN = 5;
export const MAX_LAYOUT_ID_LENGTH = 48;
const EPSILON = 1e-9;
const ID_SLUG = /^[a-z0-9][a-z0-9-]*$/u;
const NUMERIC_FIELDS = ["widthIn", "heightIn", "bleedIn", "topIn", "bottomIn", "outsideIn", "gutterIn"] as const;
const MARGIN_PRESETS: readonly string[] = ["standard", "minimal"] satisfies HardcoverMarginPreset[];

// `pageCount` is the expected interior page count; it sets the minimum gutter band (KDP table).
export function validateLayoutPreset(proposal: unknown, pageCount = 0): LayoutValidation {
  const issues: LayoutIssue[] = [];
  const fail = (code: LayoutIssueCode, field?: keyof LayoutPresetProposal) => { issues.push(field ? { code, field } : { code }); };
  if (!proposal || typeof proposal !== "object" || Array.isArray(proposal)) return { ok: false, issues: [{ code: "invalid-preset" }], textAreaIn: null };
  const p = proposal as Record<string, unknown>;

  if (typeof p.id !== "string" || p.id.length > MAX_LAYOUT_ID_LENGTH || !ID_SLUG.test(p.id)) fail("invalid-id", "id");
  if (typeof p.marginPreset !== "string" || !MARGIN_PRESETS.includes(p.marginPreset)) fail("unknown-margin-preset", "marginPreset");
  const trim = Number.isInteger(p.trimIndex) ? KDP_HARDCOVER_TRIMS[p.trimIndex as number] : undefined;
  if (!trim) fail("unknown-trim", "trimIndex");

  const n: Partial<Record<typeof NUMERIC_FIELDS[number], number>> = {};
  for (const field of NUMERIC_FIELDS) {
    const value = p[field];
    if (typeof value === "number" && Number.isFinite(value)) n[field] = value;
    else fail("not-finite", field);
  }
  if (trim && n.widthIn !== undefined && n.heightIn !== undefined && (Math.abs(n.widthIn - trim.widthIn) > EPSILON || Math.abs(n.heightIn - trim.heightIn) > EPSILON)) fail("trim-mismatch", "widthIn");
  // Hardcover is no-bleed.
  if (n.bleedIn !== undefined && Math.abs(n.bleedIn) > EPSILON) fail("bleed-unsupported", "bleedIn");
  for (const field of ["topIn", "bottomIn", "outsideIn"] as const) {
    if (n[field] !== undefined && n[field] < KDP_HARDCOVER_OUTSIDE_IN - EPSILON) fail("margin-too-small", field);
  }
  const pages = Number.isFinite(pageCount) && pageCount > 0 ? pageCount : 0;
  if (n.gutterIn !== undefined && n.gutterIn < kdpHardcoverGutterIn(pages) - EPSILON) fail("gutter-too-small", "gutterIn");

  let textAreaIn: LayoutValidation["textAreaIn"] = null;
  if (n.widthIn !== undefined && n.heightIn !== undefined && n.outsideIn !== undefined && n.gutterIn !== undefined && n.topIn !== undefined && n.bottomIn !== undefined) {
    textAreaIn = { width: round(n.widthIn - n.outsideIn - n.gutterIn), height: round(n.heightIn - n.topIn - n.bottomIn) };
    if (textAreaIn.width < MIN_TEXT_WIDTH_IN - EPSILON || textAreaIn.height < MIN_TEXT_HEIGHT_IN - EPSILON) fail("text-area-too-small");
  }
  return { ok: issues.length === 0, issues, textAreaIn };
}

function round(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}
