/** Snap rules for the phone lexicon sheet. Distances are in CSS pixels. */

export const TAP_MOVEMENT_PX = 10;
export const SHEET_DISTANCE_PX = 80;
/** A deliberate swipe, in pixels per millisecond. */
export const SHEET_FLICK_PX_PER_MS = 0.6;
/** From the full detent, a faster downward flick dismisses instead of stopping at medium. */
export const SHEET_DISMISS_FLICK_PX_PER_MS = 1.1;
export const MEDIUM_FRACTION = 0.45;
export const FULL_TOP_INSET_PX = 10;
export const SHEET_HEADER_PX = 52;

export type SheetDetent = "medium" | "full" | "closed";

/**
 * Where the sheet rests after a drag.
 * `deltaY` and `velocityY` are positive when the finger moves down.
 */
export function resolveSheetDetent(from: "medium" | "full", deltaY: number, velocityY: number): SheetDetent {
  const flungUp = velocityY <= -SHEET_FLICK_PX_PER_MS;
  const flungDown = velocityY >= SHEET_FLICK_PX_PER_MS;
  const pulledUp = deltaY <= -SHEET_DISTANCE_PX;
  const pulledDown = deltaY >= SHEET_DISTANCE_PX;

  if (from === "medium") {
    if (flungUp || pulledUp) return "full";
    if (flungDown || pulledDown) return "closed";
    return "medium";
  }

  if (velocityY >= SHEET_DISMISS_FLICK_PX_PER_MS && deltaY > 0) return "closed";
  if (flungDown || pulledDown) return "medium";
  return "full";
}

/** A press that stays inside this distance is a tap, not a scroll. */
export function isTap(distancePx: number): boolean {
  return distancePx < TAP_MOVEMENT_PX;
}

export function pointerVelocity(samples: ReadonlyArray<{ y: number; t: number }>): number {
  if (samples.length < 2) return 0;
  const last = samples[samples.length - 1];
  const first = samples[Math.max(0, samples.length - 5)];
  const elapsed = last.t - first.t;
  if (elapsed <= 0) return 0;
  return (last.y - first.y) / elapsed;
}

/**
 * Full height leaves 10px under the safe area. Medium is 45% of the viewport,
 * or the content height when that is shorter.
 * `contentHeight` is null until the body has been measured.
 */
export function sheetLayout(viewportHeight: number, safeTop: number, contentHeight: number | null) {
  const topInset = safeTop + FULL_TOP_INSET_PX;
  const full = Math.max(0, viewportHeight - topInset);
  const preferredMedium = Math.round(viewportHeight * MEDIUM_FRACTION);
  const fitted = contentHeight == null ? preferredMedium : SHEET_HEADER_PX + Math.max(0, contentHeight);
  const medium = Math.min(preferredMedium, fitted, full);
  return {
    topInset,
    full,
    medium,
    mediumOffset: Math.max(0, full - medium),
  };
}
