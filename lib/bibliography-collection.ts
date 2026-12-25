// Claude (#157): first slice of automatic bibliography generation, a pure collection helper.
// Takes already-validated sources (see #156 for record validation; this file does not import
// it) and returns one entry per explicit source id in a deterministic order. It inserts no
// citations, formats nothing and is not wired into export.
//
// Rules: identity is the exact source id only, never the title, so two different works with
// the same title are both kept. Text is passed through untouched. Ordering never depends on
// the runtime locale.

export type BibliographySource = {
  // Explicit, caller-owned identity. Compared exactly.
  id: string;
  title: string;
  authors?: readonly string[];
  year?: number;
};

export type BibliographyEntry = { id: string; title: string; authors: string[]; year?: number };

export type BibliographyResult = {
  entries: BibliographyEntry[];
  // Ids supplied more than once with different content. The first one is kept.
  conflictingIds: string[];
  // Count of exact repeats of an id with identical content (harmless).
  mergedRepeats: number;
  // Sources skipped because they had no usable id or title.
  invalid: number;
  // With `citedIds`: cited ids that match no source, in the order first cited.
  unknownCitedIds: string[];
};

const BIDI = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu;
// Comparison key only; the entry text itself is never changed.
const sortKey = (text: string) => text.replace(/\s+/gu, " ").trim().normalize("NFC").replace(BIDI, "").toLocaleLowerCase("und");
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const usable = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;

function sameContent(a: BibliographyEntry, b: BibliographyEntry): boolean {
  return a.title === b.title && a.year === b.year && a.authors.length === b.authors.length && a.authors.every((name, i) => name === b.authors[i]);
}

// `citedIds` (optional) limits the bibliography to the sources actually cited, in any order.
export function collectBibliography(sources: readonly BibliographySource[], citedIds?: readonly string[]): BibliographyResult {
  const byId = new Map<string, BibliographyEntry>();
  const conflicts: string[] = [];
  let mergedRepeats = 0;
  let invalid = 0;
  for (const source of Array.isArray(sources) ? sources : []) {
    if (!source || typeof source !== "object" || !usable(source.id) || !usable(source.title)) { invalid++; continue; }
    const authors = Array.isArray(source.authors) ? source.authors.filter(usable) : [];
    const year = typeof source.year === "number" && Number.isInteger(source.year) ? source.year : undefined;
    const entry: BibliographyEntry = { id: source.id, title: source.title, authors, ...(year !== undefined ? { year } : {}) };
    const existing = byId.get(source.id);
    if (!existing) { byId.set(source.id, entry); continue; }
    if (sameContent(existing, entry)) mergedRepeats++;
    else if (!conflicts.includes(source.id)) conflicts.push(source.id);
  }

  let selected = [...byId.values()];
  const unknownCitedIds: string[] = [];
  if (citedIds) {
    const cited = new Set<string>();
    for (const id of citedIds) {
      if (!usable(id)) continue;
      if (byId.has(id)) cited.add(id);
      else if (!unknownCitedIds.includes(id)) unknownCitedIds.push(id);
    }
    selected = selected.filter(entry => cited.has(entry.id));
  }

  // Author-led, with untitled-author works filed under their title. Ties fall through to title,
  // year (undated last) and finally the id, so the order is total and repeatable.
  const keyed = selected.map(entry => ({ entry, lead: sortKey(entry.authors[0] ?? entry.title), title: sortKey(entry.title) }));
  keyed.sort((a, b) =>
    compare(a.lead, b.lead) || compare(a.title, b.title) ||
    (a.entry.year ?? Infinity) - (b.entry.year ?? Infinity) || compare(a.entry.id, b.entry.id));
  return { entries: keyed.map(k => k.entry), conflictingIds: conflicts, mergedRepeats, invalid, unknownCitedIds };
}
