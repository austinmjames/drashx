// Claude (#183): advisory-only consistency check over synthetic paired translation terms. Each
// occurrence says "source term T was rendered as R at ref X". Terms that were rendered more than one
// way are reported as findings for a human to review. Nothing here edits text: findings carry no
// replacement or suggestion, the input is never changed, and there is no source-text access,
// editor, or glossary dependency.

export type TermOccurrence = { id: string; term: string; rendering: string; ref: string; context?: string };
// An occurrence in `context` for `term` is excused; if `renderings` is given, only those renderings are.
export type ConsistencyException = { term: string; context: string; renderings?: string[] };
export type RenderingGroup = { form: string; key: string; count: number; refs: string[] };
export type ConsistencyFinding = {
  advisory: true;
  term: string;
  key: string;
  renderings: RenderingGroup[];
  excused: number;
};
export type ConsistencyIssueCode = "invalid-occurrence" | "duplicate-id" | "invalid-exception" | "too-many-occurrences";
export type ConsistencyIssue = { index: number; code: ConsistencyIssueCode; kind?: "occurrence" | "exception" };
export type ConsistencyReport = { findings: ConsistencyFinding[]; checked: number; issues: ConsistencyIssue[] };

export const MAX_OCCURRENCES = 5000;
const MAX_TEXT = 200;
const IGNORABLE = /[\u0591-\u05C7\u0300-\u036F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/gu;
const HEBREW_FINALS: Record<string, string> = { "\u05DA": "\u05DB", "\u05DD": "\u05DE", "\u05DF": "\u05E0", "\u05E3": "\u05E4", "\u05E5": "\u05E6" };
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

// Comparison key: canonical form, case, points, accents and direction marks ignored; apostrophes
// vanish ("God's" is "Gods"); every other punctuation or symbol acts as a space ("love-kindness" is
// "love kindness"). Display text never goes through this.
export function consistencyKey(value: unknown): string | null {
  if (typeof value !== "string" || value.length > MAX_TEXT) return null;
  const folded = value.normalize("NFD").replace(IGNORABLE, "").normalize("NFC").toLowerCase()
    .replace(/[\u05DA\u05DD\u05DF\u05E3\u05E5]/gu, ch => HEBREW_FINALS[ch]).replace(/\u03C2/gu, "\u03C3")
    .replace(/['\u2019\u02BC\u05F3]/gu, "").replace(/[\p{P}\p{S}]+/gu, " ").replace(/\s+/gu, " ").trim();
  return folded === "" ? null : folded;
}

const display = (value: string) => value.normalize("NFC").replace(/\s+/gu, " ").trim();
function naturalCompare(a: string, b: string): number {
  const pa = a.match(/\d+|\D+/gu) ?? [], pb = b.match(/\d+|\D+/gu) ?? [];
  for (let i = 0; i < Math.min(pa.length, pb.length); i++) {
    const numeric = /^\d/u.test(pa[i]) && /^\d/u.test(pb[i]);
    const diff = numeric ? Number(pa[i]) - Number(pb[i]) || pa[i].length - pb[i].length : cmp(pa[i], pb[i]);
    if (diff) return Math.sign(diff);
  }
  return pa.length - pb.length;
}

type Occ = { term: string; termKey: string; rendering: string; renderingKey: string; ref: string; contextKey: string | null };

export function checkTranslationConsistency(occurrences: unknown, exceptions: unknown = []): ConsistencyReport {
  const issues: ConsistencyIssue[] = [];
  const findings: ConsistencyFinding[] = [];
  if (!Array.isArray(occurrences)) return { findings, checked: 0, issues: [{ index: -1, code: "invalid-occurrence", kind: "occurrence" }] };

  // Exceptions: term + context, optionally limited to certain renderings.
  const excused = new Map<string, { any: boolean; renderings: Set<string> }>();
  (Array.isArray(exceptions) ? exceptions : [null]).forEach((raw, index) => {
    const e = raw as Partial<ConsistencyException> | null;
    const term = e && typeof e === "object" ? consistencyKey(e.term) : null;
    const context = e && typeof e === "object" ? consistencyKey(e.context) : null;
    const list = e && typeof e === "object" && e.renderings !== undefined ? e.renderings : null;
    const keys = Array.isArray(list) ? list.map(consistencyKey) : null;
    if (!term || !context || (list !== null && (!keys || keys.length === 0 || keys.some(k => k === null)))) { issues.push({ index: Array.isArray(exceptions) ? index : -1, code: "invalid-exception", kind: "exception" }); return; }
    const entry = excused.get(`${term}\u0000${context}`) ?? { any: false, renderings: new Set<string>() };
    if (keys) keys.forEach(k => entry.renderings.add(k!)); else entry.any = true;
    excused.set(`${term}\u0000${context}`, entry);
  });

  const valid: Occ[] = [];
  const ids = new Set<string>();
  occurrences.forEach((raw, index) => {
    if (index >= MAX_OCCURRENCES) { if (index === MAX_OCCURRENCES) issues.push({ index, code: "too-many-occurrences", kind: "occurrence" }); return; }
    const o = raw as Partial<TermOccurrence> | null;
    const termKey = o && typeof o === "object" ? consistencyKey(o.term) : null;
    const renderingKey = o && typeof o === "object" ? consistencyKey(o.rendering) : null;
    const contextKey = o && typeof o === "object" && o.context !== undefined ? consistencyKey(o.context) : null;
    if (!o || typeof o !== "object" || typeof o.id !== "string" || o.id === "" || o.id.length > 64 || !termKey || !renderingKey ||
      typeof o.ref !== "string" || o.ref === "" || o.ref.length > MAX_TEXT || (o.context !== undefined && !contextKey)) {
      issues.push({ index, code: "invalid-occurrence", kind: "occurrence" }); return;
    }
    if (ids.has(o.id)) { issues.push({ index, code: "duplicate-id", kind: "occurrence" }); return; }
    ids.add(o.id);
    valid.push({ term: display(o.term as string), termKey, rendering: display(o.rendering as string), renderingKey, ref: o.ref, contextKey });
  });

  const byTerm = new Map<string, Occ[]>();
  for (const occ of valid) (byTerm.get(occ.termKey) ?? byTerm.set(occ.termKey, []).get(occ.termKey)!).push(occ);
  for (const [key, group] of byTerm) {
    let excusedCount = 0;
    const kept: Occ[] = [];
    for (const occ of group) {
      const rule = occ.contextKey ? excused.get(`${key}\u0000${occ.contextKey}`) : undefined;
      if (rule && (rule.any || rule.renderings.has(occ.renderingKey))) excusedCount++; else kept.push(occ);
    }
    const byRendering = new Map<string, { forms: Map<string, number>; refs: string[] }>();
    for (const occ of kept) {
      const r = byRendering.get(occ.renderingKey) ?? { forms: new Map<string, number>(), refs: [] as string[] };
      r.forms.set(occ.rendering, (r.forms.get(occ.rendering) ?? 0) + 1);
      r.refs.push(occ.ref);
      byRendering.set(occ.renderingKey, r);
    }
    if (byRendering.size < 2) continue;
    const renderings: RenderingGroup[] = [...byRendering].map(([rkey, r]) => ({
      form: [...r.forms].sort((a, b) => b[1] - a[1] || cmp(a[0], b[0]))[0][0], key: rkey, count: r.refs.length, refs: r.refs.sort(naturalCompare),
    })).sort((a, b) => b.count - a.count || cmp(a.key, b.key));
    const term = [...new Set(group.map(g => g.term))].sort(cmp)[0];
    findings.push({ advisory: true, term, key, renderings, excused: excusedCount });
  }
  findings.sort((a, b) => cmp(a.key, b.key));
  return { findings, checked: valid.length, issues };
}
