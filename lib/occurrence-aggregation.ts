// Claude (#175): pure occurrence aggregation over supplied tokens. Roots and lemmas are grouped
// separately, by a normalized key, and each group keeps the original spellings for display. The
// result never depends on the order tokens were supplied in. No token schema changes: callers pass
// only the four fields below.

export type OccurrenceToken = { ref: string; position: number; lemma?: string | null; root?: string | null };
export type OccurrenceForm = { form: string; count: number };
export type OccurrenceHit = { ref: string; position: number };
export type OccurrenceGroup = {
  key: string;
  // The most frequent original spelling (ties: lowest code point order), for display.
  display: string;
  count: number;
  forms: OccurrenceForm[];
  occurrences: OccurrenceHit[];
};
export type OccurrenceIssueCode = "invalid-token" | "duplicate-token";
export type OccurrenceIssue = { index: number; code: OccurrenceIssueCode };
export type OccurrenceAggregation = {
  lemmas: OccurrenceGroup[];
  roots: OccurrenceGroup[];
  // Tokens counted once, and how many of them had no usable lemma / root.
  tokenCount: number;
  missing: { lemma: number; root: number };
  issues: OccurrenceIssue[];
};

const IGNORABLE = /[\u0591-\u05C7\u0300-\u036F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/gu;
const HEBREW_FINALS: Record<string, string> = { "\u05DA": "\u05DB", "\u05DD": "\u05DE", "\u05DF": "\u05E0", "\u05E3": "\u05E4", "\u05E5": "\u05E6" };

// Key for grouping only: drops Hebrew points and cantillation, Greek accents and breathings,
// invisible direction marks, case, and final letter forms. Display text never goes through this.
export function occurrenceKey(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const folded = value.normalize("NFD").replace(IGNORABLE, "").normalize("NFC").toLowerCase()
    .replace(/[\u05DA\u05DD\u05DF\u05E3\u05E5]/gu, ch => HEBREW_FINALS[ch]).replace(/\u03C2/gu, "\u03C3")
    .replace(/\s+/gu, " ").trim();
  // Punctuation beside a word is not part of it. A closing bracket stays when the word opens one, as in "εἴκοσι(ν)".
  const start = folded.replace(/^[[\]()0-9,.;\u00B7\u0387\u037E\u2014\u2019 ]+/u, "");
  const key = start.includes("(") ? start : start.replace(/[[\])0-9,.;\u00B7\u0387\u037E\u2014\u2019 ]+$/u, "");
  return key === "" ? null : key;
}

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
// "Gen.1.2" sorts before "Gen.1.10": digit runs compare as numbers, everything else by code unit.
function naturalCompare(a: string, b: string): number {
  const pa = a.match(/\d+|\D+/gu) ?? [], pb = b.match(/\d+|\D+/gu) ?? [];
  for (let i = 0; i < Math.min(pa.length, pb.length); i++) {
    const x = pa[i], y = pb[i];
    const numeric = /^\d/u.test(x) && /^\d/u.test(y);
    const diff = numeric ? Number(x) - Number(y) || x.length - y.length : cmp(x, y);
    if (diff) return Math.sign(diff);
  }
  return pa.length - pb.length;
}

type Builder = { forms: Map<string, number>; hits: OccurrenceHit[] };

function finish(groups: Map<string, Builder>): OccurrenceGroup[] {
  const out: OccurrenceGroup[] = [];
  for (const [key, group] of groups) {
    const forms = [...group.forms].map(([form, count]) => ({ form, count })).sort((a, b) => b.count - a.count || cmp(a.form, b.form));
    const occurrences = group.hits.sort((a, b) => naturalCompare(a.ref, b.ref) || a.position - b.position);
    out.push({ key, display: forms[0].form, count: occurrences.length, forms, occurrences });
  }
  return out.sort((a, b) => b.count - a.count || cmp(a.key, b.key));
}

export function aggregateOccurrences(tokens: unknown): OccurrenceAggregation {
  const issues: OccurrenceIssue[] = [];
  const lemmas = new Map<string, Builder>();
  const roots = new Map<string, Builder>();
  const missing = { lemma: 0, root: 0 };
  let tokenCount = 0;
  if (!Array.isArray(tokens)) return { lemmas: [], roots: [], tokenCount, missing, issues: [{ index: -1, code: "invalid-token" }] };
  const seen = new Set<string>();

  tokens.forEach((raw, index) => {
    const t = raw as Partial<OccurrenceToken> | null;
    if (!t || typeof t !== "object" || typeof t.ref !== "string" || t.ref === "" || !Number.isInteger(t.position) || (t.position as number) < 0) { issues.push({ index, code: "invalid-token" }); return; }
    // The same word at the same place supplied twice is one occurrence.
    const id = `${t.ref}\u0000${t.position}`;
    if (seen.has(id)) { issues.push({ index, code: "duplicate-token" }); return; }
    seen.add(id);
    tokenCount++;
    const hit = { ref: t.ref, position: t.position as number };
    for (const [value, groups, slot] of [[t.lemma, lemmas, "lemma"], [t.root, roots, "root"]] as const) {
      const key = occurrenceKey(value);
      if (key === null) { missing[slot]++; continue; }
      const form = (value as string).normalize("NFC").replace(/\s+/gu, " ").trim();
      const group: Builder = groups.get(key) ?? { forms: new Map<string, number>(), hits: [] as OccurrenceHit[] };
      group.forms.set(form, (group.forms.get(form) ?? 0) + 1);
      group.hits.push({ ...hit });
      groups.set(key, group);
    }
  });
  return { lemmas: finish(lemmas), roots: finish(roots), tokenCount, missing, issues };
}
