/**
 * KDP hardcover export preset.
 *
 * Hardcover offers five fixed trims and no custom size. 7 × 10 in is the
 * closest of those to the ArtScroll Stone Edition Chumash (8 × 9.5 in).
 * Page limits and the gutter steps are from KDP's "Set Trim Size, Bleed,
 * and Margins" table, which applies to hardcover for the 75–550 page range.
 */

export const KDP_HARDCOVER_TRIMS = [
  { widthIn: 5.5, heightIn: 8.5 },
  { widthIn: 6, heightIn: 9 },
  { widthIn: 6.14, heightIn: 9.21 },
  { widthIn: 7, heightIn: 10 },
  { widthIn: 8.25, heightIn: 11 },
] as const;

export const KDP_HARDCOVER_PAGE_MIN = 75;
export const KDP_HARDCOVER_PAGE_MAX = 550;

/** Outside edges with no bleed. KDP's floor is 0.25 in; we set 0.5 in. */
export const KDP_HARDCOVER_OUTSIDE_IN = 0.5;

/** Allow glyph ink (especially Hebrew combining marks) to overhang its text box.
 * Four points above the printer's minimum remains compact while keeping the ink inside it. */
export const KDP_MINIMAL_GUTTER_INK_ALLOWANCE_IN = 4 / 72;

export const PRINT_PRESET = {
  id: "kdp-hardcover-7x10",
  binding: "hardcover" as const,
  widthIn: 7,
  heightIn: 10,
  bleedIn: 0,
  outsideIn: KDP_HARDCOVER_OUTSIDE_IN,
  pageMin: KDP_HARDCOVER_PAGE_MIN,
  pageMax: KDP_HARDCOVER_PAGE_MAX,
  reference:
    "Closest KDP hardcover trim to the ArtScroll Stone Edition Chumash (8 × 9.5 in). Hardcover cannot use a custom 8 × 9.5 trim.",
};

/** Minimum inside margin for a hardcover page count. Counts above 550 still use the last hardcover band. */
export function kdpHardcoverGutterIn(pageCount: number): number {
  if (pageCount <= 150) return 0.375;
  if (pageCount <= 300) return 0.5;
  if (pageCount <= 500) return 0.625;
  return 0.75;
}

export type HardcoverPageCountIssue = "short" | "long";

export function hardcoverPageCountIssue(pageCount: number): HardcoverPageCountIssue | null {
  if (pageCount < KDP_HARDCOVER_PAGE_MIN) return "short";
  if (pageCount > KDP_HARDCOVER_PAGE_MAX) return "long";
  return null;
}

export function hardcoverPageCountWarning(pageCount: number): string | null {
  const issue = hardcoverPageCountIssue(pageCount);
  if (issue === "short") {
    return `This volume is ${pageCount} pages. KDP hardcover needs at least ${KDP_HARDCOVER_PAGE_MIN} pages.`;
  }
  if (issue === "long") {
    return `This volume is ${pageCount} pages. KDP hardcover allows at most ${KDP_HARDCOVER_PAGE_MAX} pages. Split it into volumes for KDP hardcover.`;
  }
  return null;
}

export function hardcoverMargins(pageCount: number) {
  return {
    widthIn: PRINT_PRESET.widthIn,
    heightIn: PRINT_PRESET.heightIn,
    bleedIn: PRINT_PRESET.bleedIn,
    topIn: PRINT_PRESET.outsideIn,
    bottomIn: PRINT_PRESET.outsideIn,
    outsideIn: PRINT_PRESET.outsideIn,
    gutterIn: kdpHardcoverGutterIn(pageCount) + KDP_MINIMAL_GUTTER_INK_ALLOWANCE_IN,
    warning: hardcoverPageCountWarning(pageCount),
  };
}

export const DEFAULT_HARDCOVER_TRIM_INDEX = 3;
export type HardcoverMarginPreset = "standard" | "minimal";

/** No-bleed trim and mirrored page margins for the chosen settings. */
export function hardcoverPreset(trimIndex: number, preset: HardcoverMarginPreset, pageCount: number) {
  const trim = KDP_HARDCOVER_TRIMS[trimIndex];
  if (!trim) throw new RangeError("Choose a supported hardcover trim.");
  const band = pageCount <= 150 ? 0 : pageCount <= 300 ? 1 : pageCount <= 500 ? 2 : 3;
  return {
    ...trim,
    bleedIn: 0,
    outsideIn: preset === "standard" ? 0.75 : KDP_HARDCOVER_OUTSIDE_IN,
    topIn: preset === "standard" ? 0.75 : KDP_HARDCOVER_OUTSIDE_IN,
    bottomIn: preset === "standard" ? 0.85 : KDP_HARDCOVER_OUTSIDE_IN,
    gutterIn: preset === "standard" ? [0.85, 0.95, 1.05, 1.15][band] : kdpHardcoverGutterIn(pageCount) + KDP_MINIMAL_GUTTER_INK_ALLOWANCE_IN,
  };
}
