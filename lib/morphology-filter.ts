// Claude (#174): typed exact-match filter over already-loaded morphology tokens. Pure; no search
// API, no catalog data. Matching here is deliberately *exact* and separate from text search: there
// is no substring match, case folding or stripping of Hebrew points or Greek accents. Strings are
// compared after Unicode NFC normalization only, so canonically equivalent spellings (for example
// reordered vowel points) are the same word, while different vowelling is a different word.

import type { LexiconToken } from "@/lib/lexicon-types";

export const MORPH_TAG_FIELDS = ["partOfSpeech", "gender", "number", "person", "tenseOrStem"] as const;
export const MORPH_WORD_FIELDS = ["surface", "lemma", "root"] as const;
export type MorphTagField = (typeof MORPH_TAG_FIELDS)[number];
export type MorphWordField = (typeof MORPH_WORD_FIELDS)[number];
export type MorphFilterField = MorphTagField | MorphWordField;

// One value, any of several values, or null meaning "the token has no value for this field".
export type MorphCriterion = string | null | readonly (string | null)[];
export type MorphFilter = Partial<Record<MorphFilterField, MorphCriterion>>;
export type MorphFilterIssueCode = "invalid-filter" | "unknown-field" | "invalid-criterion" | "empty-alternatives";
export type MorphFilterIssue = { code: MorphFilterIssueCode; field?: string };
export type MorphFilterResult = { tokens: LexiconToken[]; issues: MorphFilterIssue[] };

const FIELDS = new Set<string>([...MORPH_TAG_FIELDS, ...MORPH_WORD_FIELDS]);
const nfc = (value: string | null): string | null => (value === null ? null : value.normalize("NFC"));

// Criteria are intersected (AND) across fields; alternatives inside one field are a union (OR).
// A bad filter returns no tokens, never "everything", so a typo cannot widen a search.
export function filterMorphologyTokens(tokens: readonly LexiconToken[], filter: unknown): MorphFilterResult {
  const issues: MorphFilterIssue[] = [];
  if (!filter || typeof filter !== "object" || Array.isArray(filter)) return { tokens: [], issues: [{ code: "invalid-filter" }] };
  const compiled: [MorphFilterField, Set<string | null>][] = [];
  for (const [field, criterion] of Object.entries(filter as Record<string, unknown>)) {
    if (criterion === undefined) continue;
    if (!FIELDS.has(field)) { issues.push({ code: "unknown-field", field }); continue; }
    const alternatives = Array.isArray(criterion) ? criterion : [criterion];
    if (alternatives.length === 0) { issues.push({ code: "empty-alternatives", field }); continue; }
    if (alternatives.some(a => a !== null && typeof a !== "string")) { issues.push({ code: "invalid-criterion", field }); continue; }
    compiled.push([field as MorphFilterField, new Set(alternatives.map(a => nfc(a as string | null)))]);
  }
  if (issues.length) return { tokens: [], issues };
  const matches = tokens.filter(token => compiled.every(([field, allowed]) => allowed.has(nfc(token[field] ?? null))));
  return { tokens: matches, issues };
}
