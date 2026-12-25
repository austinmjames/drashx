import parts from "../data/project-icon-parts.json";
import { hueNames, type Hue } from "./site-palette";
import { projectSymbols } from "./project-symbols";

/** A project's icon (#332): a shape with an optional frame inside it, a symbol or one letter, and an optional accent.
 * Drawn in the text color. A background, if chosen, is the dark shade in light mode and the light shade in dark mode. */
const keys = <T extends object>(value: T) => Object.keys(value) as (keyof T & string)[];
export const badgeShapes = ["none", ...keys(parts.shapes)] as const;
export const badgeFrames = ["none", ...keys(parts.frames)] as const;
export const badgeAccents = ["none", ...keys(parts.accents)] as const;
export const badgeFills = ["none", ...hueNames] as const;
export const badgeSymbolGroups = { study: keys(parts.study), faith: keys(parts.faith), more: keys(projectSymbols) };
export const badgeSymbols = ["letter", "none", ...badgeSymbolGroups.study, ...badgeSymbolGroups.faith, ...badgeSymbolGroups.more] as const;
export type ProjectBadgeStyle = { shape: typeof badgeShapes[number]; frame: typeof badgeFrames[number]; accent: typeof badgeAccents[number]; fill: "none" | Hue; symbol: typeof badgeSymbols[number]; letter: string | null };

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const forbidden = /[\p{Cc}\p{Cs}\p{Z}\u061c\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff<>]/u;
/** One visible letter, number or symbol. */
export function parseBadgeGlyph(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const glyph = raw.trim().normalize("NFC");
  if (!glyph || [...glyph].length > 16 || forbidden.test(glyph) || !/[\p{L}\p{N}\p{S}\p{P}]/u.test(glyph)) return null;
  return [...graphemes.segment(glyph)].length === 1 ? glyph : null;
}
/** Until someone chooses: the first letter of the name. */
export function automaticProjectBadge(name: string): ProjectBadgeStyle {
  const base = { shape: "rounded-square", frame: "none", accent: "none", fill: "none" } as const;
  for (const { segment } of graphemes.segment(name.trim())) {
    if (!/[\p{L}\p{N}]/u.test(segment)) continue;
    const letter = parseBadgeGlyph(segment.toLocaleUpperCase()) ?? parseBadgeGlyph(segment);
    if (letter) return { ...base, symbol: "letter", letter };
  }
  return { ...base, symbol: "open-book", letter: null };
}
const one = <T extends string>(values: readonly T[], value: unknown): value is T => (values as readonly unknown[]).includes(value);
export function parseProjectBadge({ shape, frame, accent, fill, symbol, letter }: Record<string, unknown>): ProjectBadgeStyle | null {
  if (!one(badgeShapes, shape) || !one(badgeFrames, frame) || !one(badgeAccents, accent) || !one(badgeFills, fill) || !one(badgeSymbols, symbol)) return null;
  const glyph = symbol === "letter" ? parseBadgeGlyph(letter) : null;
  return symbol === "letter" && !glyph ? null : { shape, frame, accent, fill, symbol, letter: glyph };
}
/** A different icon each time, keeping the letter if there is one to keep. */
export function shuffleBadge(current: ProjectBadgeStyle, random: () => number = Math.random): ProjectBadgeStyle {
  const pick = <T,>(values: readonly T[]) => values[Math.floor(random() * values.length)];
  const symbol = pick(badgeSymbols.filter(value => value !== "none" && (value !== "letter" || current.letter)));
  // Mostly plain: a frame or an accent now and then, never both.
  const extra = random();
  return { shape: pick(badgeShapes.slice(1)), frame: extra < .3 ? pick(badgeFrames.slice(1)) : "none", accent: extra > .7 ? pick(badgeAccents.slice(1)) : "none", fill: random() < .5 ? pick(badgeFills.slice(1)) : "none", symbol, letter: symbol === "letter" ? current.letter : null };
}
