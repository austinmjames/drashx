import { consistencyKey } from "./translation-consistency";

// #189: earlier wording from the same project for verses whose original text reads the same or nearly so.
// Points, accents and punctuation are ignored when comparing. Nothing is ever filled in without a tap.

export type MemorySource = { id: number; slug: string; title: string; chapter: number; number: number; suffix: string; osis: string; original: string; body: string };
export type MemoryMatch = { id: number; reference: string; language: string; differs: number; /** The other verse's words that this verse does not have. */ words: string[]; body: string };

const SHOWN = 3, CLOSE = 0.6;
const wordsOf = (text: string) => text.split(/[\s\u05BE\u05C0\u05C3]+/u).flatMap(word => { const key = consistencyKey(word); return key ? [{ text: word, key }] : []; });

/** Which of `b`'s words appear, in order, in `a`. */
function shared(a: string[], b: string[]): boolean[] {
  const rows = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--)
    rows[i][j] = a[i] === b[j] ? rows[i + 1][j + 1] + 1 : Math.max(rows[i + 1][j], rows[i][j + 1]);
  const kept = b.map(() => false);
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    if (a[i] === b[j]) { kept[j] = true; i++; j++; } else if (rows[i + 1][j] >= rows[i][j + 1]) i++; else j++;
  }
  return kept;
}

/** The closest earlier wordings, best first. The same English is listed once. */
export function rankTranslationMatches(source: { text: string; language: string }, verses: readonly MemorySource[], label: (verse: MemorySource) => string): MemoryMatch[] {
  const own = wordsOf(source.text), keys = own.map(word => word.key), seen = new Set<string>();
  if (!own.length) return [];
  return verses.flatMap(verse => {
    const words = wordsOf(verse.original), kept = shared(keys, words.map(word => word.key)), same = kept.filter(Boolean).length;
    // Footnotes belong to the other verse, so their markers do not travel with its wording.
    const body = verse.body.replace(/\s*\{\{fn:\d+\}\}/g, "").trim();
    const closeness = 2 * same / (own.length + words.length);
    if (!body || closeness < CLOSE) return [];
    return [{ closeness, match: { id: verse.id, reference: label(verse), language: source.language, differs: Math.max(own.length, words.length) - same,
      words: words.filter((_, index) => !kept[index]).map(word => word.text), body } }];
  }).sort((a, b) => b.closeness - a.closeness)
    .filter(({ match }) => { const key = match.body.replace(/\s+/g, " "); return !seen.has(key) && seen.add(key); })
    .slice(0, SHOWN).map(({ match }) => match);
}
