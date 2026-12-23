import { SCRIPTURE_WORKS, type ScriptureWork } from "@/data/scripture-collections";

/** Public Scripture full-text search filters and limits shared by client and server. */
export const scripturePageSize = 20;
export const scriptureCorpora = ["all", ...SCRIPTURE_WORKS] as const;
export type ScriptureCorpus = typeof scriptureCorpora[number];
export type ScriptureSearchFilter = { corpus: ScriptureCorpus; book: string; page: number };

const ARABIC_MARKS = /[\u064B-\u065F\u0670\u06D6-\u06ED]/gu;
const ARABIC_TATWEEL = /\u0640/gu;

/** Fold Arabic orthography so pointed and unpointed queries match the same ayah. */
export function normalizeArabicScript(value: string) {
  return value
    .replace(ARABIC_MARKS, "")
    .replace(ARABIC_TATWEEL, "")
    .replace(/[أإآٱ]/gu, "ا")
    .replace(/ة/gu, "ه")
    .replace(/ى/gu, "ي")
    .replace(/ؤ/gu, "و")
    .replace(/ئ/gu, "ي");
}

export function normalizeScriptureQuery(value: string) {
  return normalizeArabicScript(value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim());
}
export function scriptureSearchLanguage(query: string) {
  const key = normalizeScriptureQuery(query);
  if (/[\p{Script=Hebrew}]/u.test(key)) return "hbo";
  if (/[\p{Script=Arabic}]/u.test(key)) return "ar";
  if (/[\p{Script=Greek}]/u.test(key)) return "grc";
  return "en";
}
export function canSearchScripture(query: string) {
  const key = normalizeScriptureQuery(query);
  return query.length <= 120 && Array.from(key).length >= 3 && /\p{L}/u.test(key);
}
export function parseScriptureSearchFilter(value: unknown): ScriptureSearchFilter | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const {corpus,book,page} = value as Record<string,unknown>;
  if (!scriptureCorpora.includes(corpus as ScriptureCorpus) || typeof book !== "string" || !/^[a-z0-9-]{0,100}$/.test(book) || !Number.isSafeInteger(page) || (page as number)<1 || (page as number)>2000) return null;
  return {corpus:corpus as ScriptureCorpus,book,page:page as number};
}

export function scriptureCorpusMatches(work: string, corpus: ScriptureCorpus): boolean {
  return corpus === "all" || work === corpus;
}

export function isScriptureWorkFilter(value: string): value is ScriptureWork {
  return (SCRIPTURE_WORKS as readonly string[]).includes(value);
}
