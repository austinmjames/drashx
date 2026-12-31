// Finds verses of a project translation with no text, and places where its verses do not line up with the base edition
// it was started from (#185). Reads what it is given and changes nothing.
import { verseCoverage } from "./verse-coverage";

export type TextCheckVerse = {
  chapter: number; number: number; label: string;
  /** The source leaves this verse out on purpose. */ omitted: boolean;
  /** What shows until someone edits the verse. */ base: string;
  /** False when the selected edition has no text here and another edition's text is shown. */ fromSelected: boolean;
  /** The project's own saved text, if it was edited. */ own?: string;
};
export const TEXT_ISSUES = ["empty", "missing", "other-edition", "not-in-base"] as const;
export type TextIssueKind = typeof TEXT_ISSUES[number];
export type VersePlace = { chapter: number; number: number; label: string };
export type TextCheck = {
  verses: number;
  issues: { kind: TextIssueKind; places: VersePlace[] }[];
  /** Gaps inside the available verse-number sequence. This alone does not prove intentional omission. */ skipped: { chapter: number; number: number }[];
};

const blank = (text: string) => !text.replace(/[\s\p{Cc}\p{Cf}]+/gu, "");
function issue({ own, base, omitted, fromSelected }: TextCheckVerse): TextIssueKind | null {
  if (own !== undefined) return blank(own) ? "empty" : blank(base) ? "not-in-base" : null;
  if (blank(base)) return omitted ? null : "missing";
  return fromSelected ? null : "other-edition";
}

export function checkTranslationText(verses: readonly TextCheckVerse[]): TextCheck {
  const found = new Map<TextIssueKind, VersePlace[]>(), chapters = new Map<number, number[]>();
  for (const verse of verses) {
    const numbers = chapters.get(verse.chapter) ?? [];
    numbers.push(verse.number);
    chapters.set(verse.chapter, numbers);
    const kind = issue(verse);
    if (kind) {
      const places = found.get(kind) ?? [];
      places.push({ chapter: verse.chapter, number: verse.number, label: verse.label });
      found.set(kind, places);
    }
  }
  const skipped = [...chapters].flatMap(([chapter, numbers]) => {
    const expected = Array.from({ length: Math.min(Math.max(...numbers), 1000) }, (_, index) => String(index + 1));
    return verseCoverage(expected, numbers.map(String)).missing.map(number => ({ chapter, number: Number(number) }));
  });
  return { verses: verses.length, issues: TEXT_ISSUES.flatMap(kind => found.has(kind) ? [{ kind, places: found.get(kind)! }] : []), skipped };
}
