/** The one set of colors people choose from, for avatars and project icons (#332).
 * Muted so thousands of choices still look like one site. Mirrored as CSS
 * variables in `app/globals.css`; `scripts/verify-avatar.tsx` keeps them equal. */
export const hues = {
  gray: ["#e4e6ea", "#6b7280"], ink: ["#cfd2d8", "#2b2e34"], sand: ["#ece4d6", "#94805e"], gold: ["#f3e6bf", "#a67c22"],
  orange: ["#f8dcc4", "#bd672e"], coral: ["#f7d3cc", "#b9503f"], rose: ["#f5d5df", "#a94a6c"], plum: ["#ead5ea", "#7d4483"],
  violet: ["#e0daf5", "#6353a8"], blue: ["#d3e0f8", "#3d63ad"], cyan: ["#cfe8ef", "#2f7d95"], teal: ["#cde8e1", "#2f7a6b"], green: ["#d8e8cf", "#557f3d"],
} as const satisfies Record<string, readonly [soft: string, solid: string]>;
export type Hue = keyof typeof hues;
export const hueNames = Object.keys(hues) as Hue[];

export const skins = { porcelain: "#fbe6da", fair: "#f6d3bd", warm: "#eebf9c", golden: "#dda673", tan: "#c68a5c", brown: "#a4693f", deep: "#7d4c2e", rich: "#55331f" } as const;
export const hairColors = { black: "#26242a", espresso: "#40302a", brown: "#6a4630", chestnut: "#8a5534", auburn: "#a1492c", ginger: "#cc7038", blond: "#dcb467", silver: "#a9adb5", white: "#eceae5" } as const;
export const artInk = "#23262b";
export const artWhite = "#fbfaf7";
