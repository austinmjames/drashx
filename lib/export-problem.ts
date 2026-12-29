// A reason an export cannot be built, written for the person exporting (#200).
export type PreflightPlace = { label: string; href?: string };
export class ExportProblem extends Error {
  constructor(message: string, readonly details: { places?: PreflightPlace[]; unavailable?: string[]; status?: number } = {}) { super(message); }
}
/** One line for the preview: what is wrong and what to do, then where. `more` counts places not listed. */
export type PreflightNotice = { text: string; places?: PreflightPlace[]; more?: number };

export function isPreflightNotice(value: unknown): value is PreflightNotice {
  if (!value || typeof value !== "object") return false;
  const { text, places, more } = value as PreflightNotice;
  return typeof text === "string" && (more === undefined || Number.isSafeInteger(more)) && (places === undefined || Array.isArray(places) &&
    places.every(place => !!place && typeof place.label === "string" && (place.href === undefined || typeof place.href === "string" && /^\/projects\//u.test(place.href))));
}
