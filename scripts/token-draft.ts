import type { LexiconToken } from "../lib/lexicon-types";
import { decodeGreekMorph, decodeHebrewMorph, type HebrewSegment } from "../lib/morph";
import { renderedWords } from "../lib/rendered-words";
import type { HebrewReadingWord } from "./parse-sources";
import type { HebrewLexicon } from "./lexicon-sources";
import type { GreekLexicon } from "./lexicon-sources";

export type TokenBuild = {
  tokens: LexiconToken[];
  /** Every rendered word lines up with a source word. */
  aligned: boolean;
  /** Joined source surfaces equal the stored verse. */
  exact: boolean;
};

const HEBREW_MARKS = /[\u0591-\u05AF\u05BD\u05BF\u05C0\u05C3-\u05C6־׃׀]/g;
const GREEK_PUNCT = /[.,;:··'"“”«»!?()[\]—–\u00B7\u2010-\u2015\u2018\u2019\u02B9\u02BC\u1FBD]/g;
const GREEK_SIGLA = /[\u2E00-\u2E7F\u27E6\u27E7]/g;

export function hebrewAlignKey(input: string): string {
  const stripped = input.normalize("NFC").replace(HEBREW_MARKS, "");
  return stripped.length > 0 ? stripped : input.normalize("NFC");
}

export function greekAlignKey(input: string): string {
  return input.normalize("NFC").replace(GREEK_SIGLA, "").replace(GREEK_PUNCT, "").toLowerCase();
}

export function strongsFromLemmaAttr(lemma: string | null): string | null {
  if (!lemma) return null;
  const match = /(\d+)/.exec(lemma);
  if (!match) return null;
  const number = Number(match[1]);
  if (!Number.isInteger(number) || number <= 0) return null;
  return `H${number}`;
}

function blank(position: number, surface: string): LexiconToken {
  return {
    position,
    surface,
    lemma: null,
    root: null,
    prefixes: null,
    suffixes: null,
    partOfSpeech: null,
    gender: null,
    number: null,
    person: null,
    tenseOrStem: null,
    gloss: null,
    lexiconId: null,
    morphCode: null,
  };
}

function joinPresent(values: Array<string | null>, separator: string): string | null {
  const present = values.filter((value): value is string => value != null && value.length > 0);
  return present.length > 0 ? present.join(separator) : null;
}

function keysEqual(left: string, right: string): boolean {
  return left.length > 0 && left === right;
}

/** Source index for each rendered word, or null when that word has no source row. */
export function alignIndexes(renderedKeys: string[], sourceKeys: string[]): Array<number | null> {
  const n = renderedKeys.length;
  const m = sourceKeys.length;
  if (n === m && renderedKeys.every((key, index) => keysEqual(key, sourceKeys[index] ?? ""))) {
    return renderedKeys.map((_, index) => index);
  }
  const score: number[][] = Array.from({ length: n + 1 }, () => Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      score[i][j] = keysEqual(renderedKeys[i], sourceKeys[j])
        ? score[i + 1][j + 1] + 1
        : Math.max(score[i + 1][j], score[i][j + 1]);
    }
  }
  const result: Array<number | null> = Array(n).fill(null);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (keysEqual(renderedKeys[i], sourceKeys[j])) {
      result[i] = j;
      i += 1;
      j += 1;
    } else if (score[i + 1][j] >= score[i][j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }
  return result;
}

type Piece = {
  lemma: string | null;
  root: string | null;
  gloss: string | null;
  lexiconId: string | null;
  morphCode: string | null;
  prefixes: string | null;
  suffixes: string | null;
  partOfSpeech: string | null;
  gender: string | null;
  number: string | null;
  person: string | null;
  tenseOrStem: string | null;
};

function grammarOf(segment: HebrewSegment | undefined): Pick<
  Piece,
  "partOfSpeech" | "gender" | "number" | "person" | "tenseOrStem"
> {
  return {
    partOfSpeech: segment?.partOfSpeech ?? null,
    gender: segment?.gender ?? null,
    number: segment?.number ?? null,
    person: segment?.person ?? null,
    tenseOrStem: segment?.tenseOrStem ?? null,
  };
}

function analyzeMorpheme(text: string, lemmaAttr: string | null, morph: string | null, lexicon: HebrewLexicon): Piece {
  const lexiconId = strongsFromLemmaAttr(lemmaAttr);
  const entry = lexiconId ? lexicon.get(lexiconId) : undefined;
  const decoded = morph ? decodeHebrewMorph(morph) : null;
  const segments = decoded?.segments ?? [];
  const textParts = text.split("/");
  const paired = textParts.length === segments.length;
  const textAt = (index: number) => {
    if (!paired) return null;
    const value = textParts[index]?.trim();
    return value ? value : null;
  };
  const prefixes = joinPresent(
    segments.filter((segment) => segment.role === "prefix").map((segment) => textAt(segments.indexOf(segment))),
    " ",
  );
  const suffixes = joinPresent(
    segments.filter((segment) => segment.role === "suffix").map((segment) => textAt(segments.indexOf(segment))),
    " ",
  );
  const head = segments.find((segment) => segment.role === "head");
  return {
    lemma: entry?.lemma ?? null,
    root: entry?.root ?? null,
    gloss: entry?.gloss ?? null,
    lexiconId,
    morphCode: morph,
    prefixes,
    suffixes,
    ...grammarOf(head),
  };
}

function tokenFromPieces(position: number, surface: string, pieces: Piece[]): LexiconToken {
  return {
    position,
    surface,
    lemma: joinPresent(pieces.map((piece) => piece.lemma), " · "),
    root: joinPresent(pieces.map((piece) => piece.root), " · "),
    prefixes: joinPresent(pieces.map((piece) => piece.prefixes), " "),
    suffixes: joinPresent(pieces.map((piece) => piece.suffixes), " "),
    partOfSpeech: joinPresent(pieces.map((piece) => piece.partOfSpeech), " · "),
    gender: joinPresent(pieces.map((piece) => piece.gender), " · "),
    number: joinPresent(pieces.map((piece) => piece.number), " · "),
    person: joinPresent(pieces.map((piece) => piece.person), " · "),
    tenseOrStem: joinPresent(pieces.map((piece) => piece.tenseOrStem), " · "),
    gloss: joinPresent(pieces.map((piece) => piece.gloss), " · "),
    lexiconId: joinPresent(pieces.map((piece) => piece.lexiconId), " · "),
    morphCode: joinPresent(pieces.map((piece) => piece.morphCode), " "),
  };
}

export function tokensFromHebrew(
  stored: string,
  words: HebrewReadingWord[],
  lexicon: HebrewLexicon,
): TokenBuild {
  const rendered = renderedWords(stored);
  const sourceSurfaces = words.map((word) => word.surface);
  const exact = rendered.join(" ") === sourceSurfaces.join(" ");
  const indexes = alignIndexes(rendered.map(hebrewAlignKey), sourceSurfaces.map(hebrewAlignKey));
  const aligned = rendered.length > 0 && indexes.every((index) => index != null) && new Set(indexes).size === rendered.length;
  const tokens = rendered.map((surface, position) => {
    const sourceIndex = indexes[position];
    const source = sourceIndex == null ? null : words[sourceIndex];
    if (!source) return blank(position, surface);
    const pieces = source.morphemes.map((morpheme) =>
      analyzeMorpheme(morpheme.text, morpheme.lemma, morpheme.morph, lexicon),
    );
    return tokenFromPieces(position, surface, pieces);
  });
  return { tokens, aligned, exact };
}

export type GreekMorphRow = {
  pos: string;
  parse: string;
  text: string;
  lemma: string;
};

export function parseMorphgntLines(text: string): Map<string, GreekMorphRow[]> {
  const verses = new Map<string, GreekMorphRow[]>();
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const parts = trimmed.split(/\s+/);
    if (parts.length < 7 || !/^\d{6}$/.test(parts[0])) continue;
    const chapter = Number(parts[0].slice(2, 4));
    const verse = Number(parts[0].slice(4, 6));
    const key = `${chapter}.${verse}`;
    const row: GreekMorphRow = {
      pos: parts[1],
      parse: parts[2],
      text: parts[3],
      lemma: parts[6],
    };
    const list = verses.get(key) ?? [];
    list.push(row);
    verses.set(key, list);
  }
  return verses;
}

export function tokensFromGreek(stored: string, rows: GreekMorphRow[], lexicon: GreekLexicon): TokenBuild {
  const rendered = renderedWords(stored);
  const exact = rendered.join(" ") === rows.map((row) => row.text).join(" ");
  const indexes = alignIndexes(rendered.map(greekAlignKey), rows.map((row) => greekAlignKey(row.text)));
  const aligned = rendered.length > 0 && indexes.every((index) => index != null) && new Set(indexes).size === rendered.length;
  const tokens = rendered.map((surface, position) => {
    const sourceIndex = indexes[position];
    const row = sourceIndex == null ? null : rows[sourceIndex];
    if (!row) return blank(position, surface);
    const grammar = decodeGreekMorph(row.pos, row.parse);
    const gloss = lexicon.lookup(row.lemma);
    return {
      position,
      surface,
      lemma: row.lemma.trim() || null,
      root: null,
      prefixes: null,
      suffixes: null,
      partOfSpeech: grammar.partOfSpeech,
      gender: grammar.gender,
      number: grammar.number,
      person: grammar.person,
      tenseOrStem: grammar.tenseOrStem,
      gloss: gloss?.gloss ?? null,
      lexiconId: gloss?.id ?? null,
      morphCode: `${row.pos} ${row.parse}`,
    };
  });
  return { tokens, aligned, exact };
}
