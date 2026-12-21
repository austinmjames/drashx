import { renderedWords } from "@/lib/rendered-words";
import type { LexiconToken } from "@/lib/lexicon-types";

/** One displayed word and the gloss already stored for that position. */
export type InterlinearWord = {
  position: number;
  word: string;
  gloss: string | null;
};

/**
 * Pair reader words with stored tokens by position. The surface stays the
 * rendered scripture word. A missing token or gloss stays empty; nothing here
 * invents a translation or rewrites the original text.
 */
export function interlinearWords(original: string, tokens: readonly LexiconToken[]): InterlinearWord[] {
  const words = renderedWords(original);
  const byPosition = new Map<number, LexiconToken>();
  for (const token of tokens) {
    if (!byPosition.has(token.position)) byPosition.set(token.position, token);
  }
  return words.map((word, position) => ({
    position,
    word,
    gloss: byPosition.get(position)?.gloss ?? null,
  }));
}

/**
 * A short line for the reader. The stored lexicon gloss stays complete on the
 * word-study card. This only takes the first sense and drops a following
 * parenthetical note, without inventing words.
 */
export function compactInterlinearGloss(gloss: string | null): string | null {
  if (!gloss) return null;
  let depth = 0;
  let end = gloss.length;
  for (let index = 0; index < gloss.length; index += 1) {
    const char = gloss[index];
    if (char === "(") depth += 1;
    else if (char === ")" && depth > 0) depth -= 1;
    else if (char === ";" && depth === 0) {
      end = index;
      break;
    }
  }
  let compact = gloss.slice(0, end).trim();
  const note = compact.search(/\s+\(/);
  if (note > 0) {
    const head = compact.slice(0, note).trim();
    // Keep the note when the words before it are only a lead-in, such as "or" or "i.e.".
    if (head && !/(?:\bor|\band|\bi\.e\.?|\bbut)$/i.test(head)) compact = head;
  }
  return compact.length > 0 ? compact : null;
}

/** Chapter key from a verse id such as `Gen.1.1` or `1Cor.13.4`. */
export function chapterTokenKey(osisId: string): { book: string; chapter: number } | null {
  const match = /^([1-3]?[A-Za-z]+)\.(\d+)\.\d+$/.exec(osisId);
  if (!match) return null;
  const chapter = Number(match[2]);
  if (!Number.isInteger(chapter) || chapter < 1) return null;
  return { book: match[1], chapter };
}
