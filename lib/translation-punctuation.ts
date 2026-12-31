// Finds spacing and punctuation slips in a project's own wording (#183). Advice only: it lists verses
// to look at, never quotes or changes them, and leaves alone what only the base edition wrote.
import type { TextCheckVerse, VersePlace } from "./translation-text-check";

export const PUNCTUATION_ISSUES = ["spacing", "before-mark", "after-mark", "repeated-mark", "repeated-word", "bracket", "quotes"] as const;
export type PunctuationIssueKind = typeof PUNCTUATION_ISSUES[number];
export type PunctuationIssue = { kind: PunctuationIssueKind; places: VersePlace[] };

const PAIRS: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
// Repeating a word is ordinary in Hebrew and Arabic, and in a few English phrases.
const REPEATABLE = new Set(["that", "had"]);
const REPEATED = /(?<![\p{L}\p{M}\p{N}'’-])([\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{M}]{2,})\s+\1(?![\p{L}\p{M}\p{N}'’-])/giu;
const words = (text: string) => text.replace(/\{\{fn:\d+\}\}/gu, "");

const single: Partial<Record<PunctuationIssueKind, (text: string) => boolean>> = {
  // A line break inside a verse is poetry, not a slip.
  spacing: text => /^\s|\s$|[^\S\n]{2,}/u.test(text),
  // " . . ." and " …" are ellipses. French sets a no-break space before ; : ! ?, so only an ordinary space counts.
  "before-mark": text => / +(?:[,;:!?)\]}]|\.(?!\s?\.))/u.test(text.replace(/\.(?: ?\.)+/gu, "")),
  "after-mark": text => /\p{L}[,;!?]\p{L}/u.test(text),
  "repeated-mark": text => /([,;:])\s*\1|(?<!\.)\.\.(?!\.)/u.test(text),
  "repeated-word": text => [...text.matchAll(REPEATED)].some(match => !REPEATABLE.has(match[1].toLowerCase())),
};

/** Which quotation marks a verse uses. "both" is a slip on its own. */
const quoteStyle = (text: string) => {
  const straight = /["']/u.test(text), curly = /[“”‘’]/u.test(text);
  return straight && curly ? "both" : straight ? "straight" : curly ? "curly" : null;
};

export function checkPunctuation(verses: readonly TextCheckVerse[]): PunctuationIssue[] {
  const found = new Map<PunctuationIssueKind, VersePlace[]>();
  const add = (kind: PunctuationIssueKind, { chapter, number, label }: TextCheckVerse) => { found.set(kind, [...found.get(kind) ?? [], { chapter, number, label }]); };
  const chapters = new Map<number, TextCheckVerse[]>();
  for (const verse of verses) {
    chapters.set(verse.chapter, [...chapters.get(verse.chapter) ?? [], verse]);
    if (!verse.own?.trim()) continue;
    const text = words(verse.own);
    for (const kind of PUNCTUATION_ISSUES) if (single[kind]?.(text)) add(kind, verse);
  }
  for (const rows of chapters.values()) {
    if (!rows.some(verse => verse.own?.trim())) continue;
    // A bracket may open in one verse and close in a later one.
    const open: { mark: string; verse: TextCheckVerse }[] = [], unmatched = new Set<TextCheckVerse>();
    const styles = new Map<TextCheckVerse, "straight" | "curly" | "both">();
    for (const verse of rows) {
      const text = words(verse.own ?? verse.base), style = quoteStyle(text);
      if (style) styles.set(verse, style);
      for (const mark of text.match(/[()[\]{}]/gu) ?? []) {
        if (!PAIRS[mark]) open.push({ mark, verse });
        else if (open.at(-1)?.mark === PAIRS[mark]) open.pop();
        else unmatched.add(verse);
      }
    }
    for (const { verse } of open) unmatched.add(verse);
    const count = (style: string) => [...styles.values()].filter(item => item === style).length;
    const usual = count("straight") > count("curly") ? "straight" : "curly";
    for (const verse of rows) {
      if (unmatched.has(verse)) add("bracket", verse);
      if (verse.own !== undefined && styles.has(verse) && styles.get(verse) !== usual) add("quotes", verse);
    }
  }
  return PUNCTUATION_ISSUES.flatMap(kind => found.has(kind) ? [{ kind, places: found.get(kind)! }] : []);
}
