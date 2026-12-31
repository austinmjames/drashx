/**
 * Display-only Hebrew pointing. The stored verse is never changed.
 * Word study keeps the full pointed token; only the reader span uses this.
 */

/** Niqqud, including shin/sin dots and qamats qatan. Meteg is not a vowel. */
const VOWELS = /[\u05B0-\u05BC\u05C1\u05C2\u05C7]/g;

/** Cantillation, plus meteg and rafe, which otherwise sit on the consonants. */
const CANTILLATION = /[\u0591-\u05AF\u05BD\u05BF]/g;

export type HebrewDisplayOptions = {
  vowels: boolean;
  cantillation: boolean;
};

export function stripVowels(text: string): string {
  return text.replace(VOWELS, "");
}

export function stripCantillation(text: string): string {
  return text.replace(CANTILLATION, "");
}

/** The open (פ) or closed (ס) paragraph sign, which the source text writes as a word of its own. */
export const isParagraphSign = (word: string): boolean => word === "פ" || word === "ס";

/** Maqaf (U+05BE), paseq (U+05C0), and sof pasuq (U+05C3) are always kept. A paragraph sign stays on the line of the word before it. */
export function displayHebrew(text: string, options: HebrewDisplayOptions): string {
  let next = text;
  if (!options.vowels) next = stripVowels(next);
  if (!options.cantillation) next = stripCantillation(next);
  return next.replace(/ (?=[פס](?: |$))/g, "\u00A0");
}
