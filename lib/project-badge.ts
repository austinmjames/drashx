import { projectSymbols, type ProjectSymbol } from "./project-symbols";
import { hueNames, type Hue } from "./site-palette";

/** A project's icon: a shape, a color, how the color is used, and a symbol or one letter (#332). */
export const badgeShapes = ["square", "circle", "folder", "book", "paper", "shield", "hexagon", "octagon", "diamond", "pentagon", "arch", "flower", "leaf", "ticket", "bookmark", "scroll"] as const;
export const badgeFills = hueNames;
/** Soft: a pale shape. Solid: a dark shape. Line: an outline only. */
export const badgeInks = ["soft", "solid", "line"] as const;
export const badgeSymbols = ["letter", "none", ...Object.keys(projectSymbols) as ProjectSymbol[]] as const;
export type ProjectBadgeStyle = { shape: typeof badgeShapes[number]; fill: Hue; ink: typeof badgeInks[number]; symbol: typeof badgeSymbols[number]; letter: string | null };

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const forbidden = /[\p{Cc}\p{Cs}\p{Z}\u061c\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff<>]/u;
/** One visible letter, number or symbol. */
export function parseBadgeGlyph(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const glyph = raw.trim().normalize("NFC");
  if (!glyph || [...glyph].length > 16 || forbidden.test(glyph) || !/[\p{L}\p{N}\p{S}\p{P}]/u.test(glyph)) return null;
  return [...graphemes.segment(glyph)].length === 1 ? glyph : null;
}
/** Until someone chooses: the first letter, in a color that follows from the name, so projects already differ. */
export function automaticProjectBadge(name: string): ProjectBadgeStyle {
  let sum = 0;
  for (const letter of name.trim()) sum = (sum * 31 + letter.codePointAt(0)!) % 100_003;
  const base = { shape: "square", fill: hueNames[sum % hueNames.length], ink: "soft" } as const;
  for (const { segment } of graphemes.segment(name.trim())) {
    if (!/[\p{L}\p{N}]/u.test(segment)) continue;
    const letter = parseBadgeGlyph(segment.toLocaleUpperCase()) ?? parseBadgeGlyph(segment);
    if (letter) return { ...base, symbol: "letter", letter };
  }
  return { ...base, symbol: "book-open", letter: null };
}
const one = <T extends string>(values: readonly T[], value: unknown): value is T => (values as readonly unknown[]).includes(value);
export function parseProjectBadge({ shape, fill, symbol, ink, letter }: Record<string, unknown>): ProjectBadgeStyle | null {
  if (!one(badgeShapes, shape) || !one(badgeFills, fill) || !one(badgeSymbols, symbol) || !one(badgeInks, ink)) return null;
  const glyph = symbol === "letter" ? parseBadgeGlyph(letter) : null;
  return symbol === "letter" && !glyph ? null : { shape, fill, symbol, ink, letter: glyph };
}
/** A different icon each time, keeping the letter if there is one to keep. */
export function shuffleBadge(current: ProjectBadgeStyle, random: () => number = Math.random): ProjectBadgeStyle {
  const pick = <T,>(values: readonly T[]) => values[Math.floor(random() * values.length)];
  const symbol = pick(badgeSymbols.filter(value => value !== "none" && (value !== "letter" || current.letter)));
  return { shape: pick(badgeShapes), fill: pick(badgeFills), ink: pick(badgeInks), symbol, letter: symbol === "letter" ? current.letter : null };
}
