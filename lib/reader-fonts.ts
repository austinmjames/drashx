import { Noto_Serif, Noto_Serif_Hebrew } from "next/font/google";

/**
 * The same scripture faces as lib/fonts.ts, requested early. Only the reader routes import this,
 * so the text does not move when its font arrives and no other page downloads it.
 */
const hebrew = Noto_Serif_Hebrew({
  subsets: ["hebrew"],
  weight: ["400", "600"],
  display: "swap",
  variable: "--font-noto-hebrew",
});

const greek = Noto_Serif({
  subsets: ["greek", "greek-ext", "latin"],
  weight: ["400", "600"],
  display: "swap",
  variable: "--font-noto-serif",
});

export const readerFontClass = `${hebrew.variable} ${greek.variable}`;
