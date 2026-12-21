export const badgeShapes = ["folder", "book", "paper", "shield", "circle"] as const;
export const badgeFills = ["blue", "violet", "teal", "gold", "slate"] as const;
export const badgeSymbols = ["none", "leaf", "flame", "scales", "star", "sparkle", "letter"] as const;
export const badgeInks = ["navy", "plum", "forest", "umber", "charcoal"] as const;

export type ProjectBadgeStyle = {
  shape: typeof badgeShapes[number];
  fill: typeof badgeFills[number];
  symbol: typeof badgeSymbols[number];
  ink: typeof badgeInks[number];
  letter: string | null;
};

export const badgeDraftDefault: ProjectBadgeStyle = {
  shape: "folder", fill: "blue", symbol: "leaf", ink: "navy", letter: null,
};

function contains<T extends string>(values: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (values as readonly string[]).includes(value);
}

export function parseProjectBadge({ shape, fill, symbol, ink, letter }: Record<string, unknown>): ProjectBadgeStyle | null {
  if (!contains(badgeShapes, shape) || !contains(badgeFills, fill) || !contains(badgeSymbols, symbol) || !contains(badgeInks, ink)) return null;
  const glyph = typeof letter === "string" ? letter.trim().normalize("NFC") : "";
  if (symbol === "letter" && !/^[\p{L}\p{N}]$/u.test(glyph)) return null;
  return { shape, fill, symbol, ink, letter: symbol === "letter" ? glyph : null };
}
