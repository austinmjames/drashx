import { normalizeStrongId } from "./strongs-lookup";

export type ConcordanceLanguage = "he" | "grc";
/** Verified dictionary entries and attested forms only; display fields are not normalized. */
export type ConcordanceLexeme = {
  id: string;
  language: ConcordanceLanguage;
  lemma: string;
  transliteration: string | null;
  /** Other verified source or derived romanizations; never guessed. */
  transliterationAliases?: readonly string[];
  gloss: string | null;
  definition?: string | null;
  forms: readonly string[];
};
export type ConcordanceMatchReason = "number" | "lemma" | "form" | "transliteration" | "exact meaning" | "phrase" | "words" | "prefix" | "similar meaning";
export type ConcordanceSearchMatch = { entry: ConcordanceLexeme; reason: ConcordanceMatchReason };
type Prepared = {
  entry: ConcordanceLexeme;
  lemma: string;
  forms: Set<string>;
  roman: Set<string>;
  gloss: string;
  definition: string;
  words: string[];
};

const maxQueryLength = 100;
const maxResults = 40;
const foldMarks = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().normalize("NFC");
export const normalizeConcordanceSpelling = (s: string) => foldMarks(s).replace(/ς/g, "σ").replace(/[\p{P}\p{Z}\s]+/gu, "");
const foldRoman = (s: string) => foldMarks(s).replace(/['’ʼʻʾʿ\s-]+/g, "");
const foldGloss = (s: string) => foldMarks(s).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const wordsOf = (s: string) => s ? s.split(" ") : [];
const prefixFor = (language: ConcordanceLanguage) => language === "he" ? "H" : "G";

/** Prepare once on the server from a bounded, attributed lexical catalog; never send the whole index to the client. */
export function prepareConcordanceSearch(entries: readonly ConcordanceLexeme[]): Prepared[] {
  const out: Prepared[] = [];
  for (const entry of entries) {
    if (normalizeStrongId(entry.id) !== entry.id || !entry.id.startsWith(prefixFor(entry.language)) || !entry.lemma.trim()) continue;
    const gloss = foldGloss(entry.gloss ?? "");
    const definition = foldGloss(entry.definition ?? "");
    out.push({
      entry,
      lemma: normalizeConcordanceSpelling(entry.lemma),
      forms: new Set(entry.forms.map(normalizeConcordanceSpelling).filter(Boolean)),
      roman: new Set([entry.transliteration ?? "", ...(entry.transliterationAliases ?? [])].map(foldRoman).filter(Boolean)),
      gloss, definition,
      words: [...new Set([...wordsOf(gloss), ...wordsOf(definition)])],
    });
  }
  return out;
}

// A tightly bounded edit check for one reasonably long English word. No fuzzy
// match to numbers, original scripts or very short gloss words.
function oneEdit(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  if (a.length === b.length) {
    let different = 0;
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i] && ++different > 1) return false;
    }
    return different === 1;
  }
  const [shorter, longer] = a.length < b.length ? [a, b] : [b, a];
  let i = 0;
  while (i < shorter.length && shorter[i] === longer[i]) i++;
  return shorter.slice(i) === longer.slice(i + 1);
}

type Ranked = ConcordanceSearchMatch & { rank: number };
export function searchPreparedConcordance(index: readonly Prepared[], raw: unknown, language?: ConcordanceLanguage, limit = 20): ConcordanceSearchMatch[] {
  if (typeof raw !== "string" || raw.length > maxQueryLength || !raw.trim()) return [];
  const query = raw.trim();
  const id = normalizeStrongId(query);
  const he = /\p{Script=Hebrew}/u.test(query), greek = /\p{Script=Greek}/u.test(query);
  // A mixed-script original query is not silently interpreted as either language.
  if (he && greek) return [];
  const originalLanguage = he ? "he" : greek ? "grc" : null;
  const spelling = originalLanguage ? normalizeConcordanceSpelling(query) : "";
  const roman = !originalLanguage ? foldRoman(query) : "";
  const gloss = !originalLanguage ? foldGloss(query) : "";
  const words = wordsOf(gloss);
  const cap = Number.isSafeInteger(limit) ? Math.max(1, Math.min(maxResults, limit)) : 20;
  const ranked: Ranked[] = [];
  for (const item of index) {
    const entry = item.entry;
    if (language && entry.language !== language || originalLanguage && entry.language !== originalLanguage) continue;
    let rank = -1;
    let reason: ConcordanceMatchReason = "words";
    if (id) {
      if (entry.id === id) { rank = 1000; reason = "number"; }
    } else if (originalLanguage) {
      if (spelling && item.lemma === spelling) { rank = 900; reason = "lemma"; }
      else if (spelling && item.forms.has(spelling)) { rank = 850; reason = "form"; }
      else if (spelling.length >= 2 && item.lemma.startsWith(spelling)) { rank = 500; reason = "prefix"; }
    } else if (roman && item.roman.has(roman)) { rank = 900; reason = "transliteration"; }
    else if (gloss && item.gloss === gloss) { rank = 800; reason = "exact meaning"; }
    else if (gloss && [item.gloss,item.definition].some(value => (" " + value + " ").includes(" " + gloss + " "))) { rank = 700; reason = "phrase"; }
    else if (words.length && words.every(word => item.words.includes(word))) { rank = 600; reason = "words"; }
    else if (words.length && words.every(word => word.length >= 2 && item.words.some(candidate => candidate.startsWith(word)))) { rank = 400; reason = "prefix"; }
    else if (roman.length >= 3 && [...item.roman].some(value => value.startsWith(roman))) { rank = 390; reason = "prefix"; }
    else if (words.length === 1 && words[0].length >= 4 && item.words.some(word => word.length >= 4 && oneEdit(words[0], word))) { rank = 200; reason = "similar meaning"; }
    if (rank >= 0) ranked.push({ entry, rank, reason });
  }
  ranked.sort((a, b) => b.rank - a.rank || a.entry.id[0].localeCompare(b.entry.id[0]) || Number(a.entry.id.slice(1)) - Number(b.entry.id.slice(1)) || a.entry.lemma.localeCompare(b.entry.lemma));
  const seen = new Set<string>();
  const result: ConcordanceSearchMatch[] = [];
  for (const match of ranked) {
    const key = match.entry.id + "\u0000" + normalizeConcordanceSpelling(match.entry.lemma);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ entry: match.entry, reason: match.reason });
    if (result.length === cap) break;
  }
  return result;
}
