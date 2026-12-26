import { Noto_Serif, Noto_Serif_Hebrew } from "next/font/google";

/** Scripture fonts load where Hebrew or Greek is shown. Preloading them in the shared layout sent them to every page. */
export const hebrewFont = Noto_Serif_Hebrew({
  subsets: ["hebrew"],
  weight: ["400", "600"],
  display: "swap",
  preload: false,
  variable: "--font-noto-hebrew",
});

export const greekFont = Noto_Serif({
  subsets: ["greek", "greek-ext", "latin"],
  weight: ["400", "600"],
  display: "swap",
  preload: false,
  variable: "--font-noto-serif",
});
