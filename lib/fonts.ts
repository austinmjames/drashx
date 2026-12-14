import { Noto_Serif, Noto_Serif_Hebrew } from "next/font/google";

export const hebrewFont = Noto_Serif_Hebrew({
  subsets: ["hebrew"],
  weight: ["400", "600"],
  display: "swap",
  variable: "--font-noto-hebrew",
});

export const greekFont = Noto_Serif({
  subsets: ["greek", "greek-ext", "latin"],
  weight: ["400", "600"],
  display: "swap",
  variable: "--font-noto-serif",
});
