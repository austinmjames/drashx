/** Public Scripture full-text search filters and limits shared by client and server. */
export const scripturePageSize = 20;
export const scriptureCorpora = ["all", "tanakh", "nt"] as const;
export type ScriptureCorpus = typeof scriptureCorpora[number];
export type ScriptureSearchFilter = { corpus: ScriptureCorpus; book: string; page: number };
export function normalizeScriptureQuery(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g," ").trim();
}
export function scriptureSearchLanguage(query: string) {
  const key = normalizeScriptureQuery(query);
  if (/[\p{Script=Hebrew}]/u.test(key)) return "hbo";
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
