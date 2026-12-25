// Word search over published word data (#174, #175). Parses the address, never the text itself.
import { occurrenceKey } from "./occurrence-aggregation";

export const WORD_LANGUAGES = [{ value: "he", label: "Hebrew" }, { value: "grc", label: "Greek" }] as const;
export const WORD_MATCHES = [{ value: "lemma", label: "Dictionary form" }, { value: "root", label: "Root" }, { value: "surface", label: "Exact spelling" }] as const;
export type WordLanguage = typeof WORD_LANGUAGES[number]["value"];
export type WordMatch = typeof WORD_MATCHES[number]["value"];
export const WORD_FILTERS = ["partOfSpeech", "stem", "form", "person", "gender", "number"] as const;
export type WordFilter = typeof WORD_FILTERS[number];

// The labels lib/morph.ts writes when word data is loaded.
const hebrew: Record<WordFilter, readonly string[]> = {
  partOfSpeech: ["Verb", "Noun", "Proper noun", "Adjective", "Adverb", "Preposition", "Conjunction", "Personal pronoun", "Demonstrative pronoun", "Interrogative pronoun", "Relative particle", "Negative particle", "Interrogative particle", "Object marker", "Interjection", "Cardinal number", "Ordinal number", "Gentilic"],
  stem: ["Qal", "Niphal", "Piel", "Pual", "Hiphil", "Hophal", "Hithpael", "Polel", "Hithpolel"],
  form: ["perfect", "imperfect", "sequential", "cohortative", "jussive", "imperative", "participle", "infinitive"],
  person: ["1st", "2nd", "3rd"], gender: ["Masculine", "Feminine", "Common", "Both"], number: ["Singular", "Plural", "Dual"],
};
const greek: Record<WordFilter, readonly string[]> = {
  partOfSpeech: ["Verb", "Noun", "Adjective", "Adverb", "Article", "Preposition", "Conjunction", "Particle", "Interjection", "Personal pronoun", "Demonstrative pronoun", "Interrogative pronoun", "Relative pronoun"],
  stem: ["Present", "Imperfect", "Future", "Aorist", "Perfect", "Pluperfect"],
  form: ["active", "middle", "passive", "indicative", "imperative", "subjunctive", "optative", "infinitive", "participle"],
  person: ["1st", "2nd", "3rd"], gender: ["Masculine", "Feminine", "Neuter"], number: ["Singular", "Plural"],
};
export const wordFilterValues = (language: WordLanguage) => language === "he" ? hebrew : greek;
export const wordFilterLabel = (filter: WordFilter, language: WordLanguage) => ({ partOfSpeech: "Part of speech", stem: language === "he" ? "Stem" : "Tense", form: "Form", person: "Person", gender: "Gender", number: "Number" })[filter];

export type WordQuery = { language: WordLanguage; match: WordMatch; word: string; filters: Partial<Record<WordFilter, string>>; book: string | null; after: number };
type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => typeof value === "string" ? value : "";
/** Unknown values are dropped. The word's own letters choose the language when they can. */
export function parseWordQuery(params: Params): WordQuery {
  const word = one(params.word).normalize("NFC").replace(/\s+/gu, " ").trim().slice(0, 100);
  const language: WordLanguage = /\p{Script=Hebrew}/u.test(word) ? "he" : /\p{Script=Greek}/u.test(word) ? "grc" : one(params.lang) === "grc" ? "grc" : "he";
  const values = wordFilterValues(language), after = Number(one(params.after)), book = one(params.book);
  return {
    language, word, match: WORD_MATCHES.find(item => item.value === one(params.match))?.value ?? "lemma",
    filters: Object.fromEntries(WORD_FILTERS.flatMap(key => values[key].includes(one(params[key])) ? [[key, one(params[key])]] : [])),
    book: /^[a-z0-9-]{1,80}$/u.test(book) ? book : null, after: Number.isSafeInteger(after) && after > 0 ? after : 0,
  };
}
export type WordQueryState = "empty" | "unreadable" | "ready";
/** A grammar search with no word needs a book, so it can never scan the whole library. */
export function wordQueryState(query: WordQuery): WordQueryState {
  if (occurrenceKey(query.word)) return /[\p{Script=Hebrew}\p{Script=Greek}]/u.test(query.word) ? "ready" : "unreadable";
  return query.book && Object.keys(query.filters).length ? "ready" : "empty";
}
export function wordSearchHref(query: Partial<WordQuery> & Pick<WordQuery, "language">): string {
  const params = new URLSearchParams({ lang: query.language });
  if (query.word) params.set("word", query.word);
  if (query.match && query.match !== "lemma") params.set("match", query.match);
  for (const [key, value] of Object.entries(query.filters ?? {})) if (value) params.set(key, value);
  if (query.book) params.set("book", query.book);
  if (query.after) params.set("after", String(query.after));
  return `/research/words?${params}`;
}

export type WordVerse = { id: number; slug: string; title: string; chapter: number; verse: string; original: string; words: string[] };
export type WordSummary = { words: number; verses: number; books: { slug: string; title: string; count: number }[]; lemmas: { text: string; count: number; gloss: string | null }[]; forms: { text: string; count: number }[] };
export type WordResults = { verses: WordVerse[]; summary: WordSummary | null; next: number | null };
export const WORD_PAGE = 20;
export function parseWordResults(value: unknown): WordResults | null {
  const raw = value as { verses?: unknown; summary?: WordSummary | null } | null;
  if (!raw || !Array.isArray(raw.verses)) return null;
  const verses = raw.verses as WordVerse[];
  return { verses: verses.slice(0, WORD_PAGE), summary: raw.summary ?? null, next: verses.length > WORD_PAGE ? verses[WORD_PAGE - 1].id : null };
}
/** Splits a verse for display and marks the found words. The text itself is returned unchanged. */
export function markWords(original: string, words: readonly string[]): { text: string; found: boolean }[] {
  const keys = new Set(words.map(occurrenceKey));
  // Joined Hebrew words are stored separately, so a maqaf also ends a word.
  return original.split(/([\s\u05be]+)/u).filter(Boolean).map(text => { const key = occurrenceKey(text.replace(/[\p{P}\u05c3]+/gu, "")); return { text, found: key !== null && keys.has(key) }; });
}
