// Claude (#177): validator and sort helper for explicitly supplied Gospel-parallel links. Pure and
// read-only: anchors come from the shared parser in lib/references.ts. Nothing is inferred: a link
// exists only if the caller supplied it, no transitive links are added, and "uncertainty" is
// carried as given metadata, never as a claim of theological equivalence. No corpora, no UI.

import { parseReference } from "@/lib/references";

export const GOSPELS = ["Matt", "Mark", "Luke", "John"] as const;
export const UNCERTAINTY_LEVELS = ["certain", "probable", "possible", "disputed"] as const;
export type Gospel = (typeof GOSPELS)[number];
export type Uncertainty = (typeof UNCERTAINTY_LEVELS)[number];

export type GospelParallelInput = { id: string; passages: string[]; source: string; uncertainty: Uncertainty; note?: string };
export type GospelAnchor = { osis: Gospel; chapter: number; verseStart: number; verseEnd: number; key: string };
export type GospelParallelLink = { id: string; passages: GospelAnchor[]; source: string; uncertainty: Uncertainty; note?: string; crossesChapters: boolean };
export type GospelLinkIssueCode =
  | "invalid-link" | "invalid-id" | "duplicate-id" | "invalid-source" | "invalid-uncertainty" | "invalid-note" | "too-few-passages"
  | "invalid-passage" | "not-a-gospel-verse" | "reversed-range" | "duplicate-passage" | "missing-target" | "duplicate-link";
export type GospelLinkIssue = { index: number; code: GospelLinkIssueCode; passage?: number };
export type GospelLinkResult = { links: GospelParallelLink[]; issues: GospelLinkIssue[] };

const MAX_PASSAGES = 8;
const MAX_TEXT = 200;
const REVERSED = /(\d+)\s*-\s*(\d+)\s*$/u;
const gospelOrder = new Map<string, number>(GOSPELS.map((g, i) => [g, i]));
const uncertaintyOrder = new Map<string, number>(UNCERTAINTY_LEVELS.map((u, i) => [u, i]));
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function anchor(raw: unknown): GospelAnchor | Extract<GospelLinkIssueCode, "invalid-passage" | "not-a-gospel-verse" | "reversed-range"> {
  if (typeof raw !== "string") return "invalid-passage";
  const ref = parseReference(raw);
  if (!ref) return "invalid-passage";
  if (!gospelOrder.has(ref.osis) || ref.chapter === null || ref.verseStart === null) return "not-a-gospel-verse";
  const tail = REVERSED.exec(raw);
  // The shared parser clamps a backwards range instead of rejecting it, so check the text.
  if (tail && Number(tail[2]) < Number(tail[1])) return "reversed-range";
  const verseEnd = ref.verseEnd ?? ref.verseStart;
  return { osis: ref.osis as Gospel, chapter: ref.chapter, verseStart: ref.verseStart, verseEnd, key: `${ref.osis} ${ref.chapter}:${ref.verseStart}-${verseEnd}` };
}

const compareAnchors = (a: GospelAnchor, b: GospelAnchor) =>
  gospelOrder.get(a.osis)! - gospelOrder.get(b.osis)! || a.chapter - b.chapter || a.verseStart - b.verseStart || a.verseEnd - b.verseEnd;

// `available` lists verse keys ("Matt 3:13") the reader actually has; every verse of every passage
// must be in it or the link is reported as a missing target and dropped.
export function validateGospelParallels(input: unknown, options: { available?: ReadonlySet<string> } = {}): GospelLinkResult {
  const links: GospelParallelLink[] = [];
  const issues: GospelLinkIssue[] = [];
  if (!Array.isArray(input)) return { links, issues: [{ index: -1, code: "invalid-link" }] };
  const ids = new Set<string>();
  const sets = new Set<string>();

  input.forEach((raw, index) => {
    const bad = (code: GospelLinkIssueCode, passage?: number) => { issues.push(passage === undefined ? { index, code } : { index, code, passage }); };
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) { bad("invalid-link"); return; }
    const r = raw as Partial<GospelParallelInput>;
    const before = issues.length;
    const id = typeof r.id === "string" && r.id.trim() !== "" && r.id.length <= 64 ? r.id : null;
    if (!id) bad("invalid-id"); else if (ids.has(id)) bad("duplicate-id");
    if (typeof r.source !== "string" || r.source.trim() === "" || r.source.length > MAX_TEXT) bad("invalid-source");
    if (typeof r.uncertainty !== "string" || !uncertaintyOrder.has(r.uncertainty)) bad("invalid-uncertainty");
    if (r.note !== undefined && (typeof r.note !== "string" || r.note.length > MAX_TEXT)) bad("invalid-note");

    const passages: GospelAnchor[] = [];
    if (!Array.isArray(r.passages) || r.passages.length < 2 || r.passages.length > MAX_PASSAGES) bad("too-few-passages");
    else r.passages.forEach((p, i) => { const a = anchor(p); if (typeof a === "string") bad(a, i); else passages.push(a); });
    if (issues.length > before) return;

    passages.sort(compareAnchors);
    if (new Set(passages.map(p => p.key)).size !== passages.length) { bad("duplicate-passage"); return; }
    if (options.available) {
      const missing = passages.some(p => { for (let v = p.verseStart; v <= p.verseEnd; v++) if (!options.available!.has(`${p.osis} ${p.chapter}:${v}`)) return true; return false; });
      if (missing) { bad("missing-target"); return; }
    }
    const setKey = passages.map(p => p.key).join("|");
    if (sets.has(setKey)) { bad("duplicate-link"); return; }
    ids.add(id!); sets.add(setKey);
    links.push({
      id: id!, passages, source: (r.source as string).trim(), uncertainty: r.uncertainty as Uncertainty,
      ...(r.note !== undefined ? { note: r.note } : {}),
      crossesChapters: new Set(passages.map(p => `${p.osis} ${p.chapter}`)).size > 1,
    });
  });
  return { links: sortGospelParallels(links), issues };
}

// Stable, input-order-independent: first passage in Gospel order, then more certain first, then id.
export function sortGospelParallels(links: readonly GospelParallelLink[]): GospelParallelLink[] {
  return [...links].sort((a, b) => {
    for (let i = 0; i < Math.min(a.passages.length, b.passages.length); i++) { const d = compareAnchors(a.passages[i], b.passages[i]); if (d) return d; }
    return a.passages.length - b.passages.length || uncertaintyOrder.get(a.uncertainty)! - uncertaintyOrder.get(b.uncertainty)! || cmp(a.id, b.id);
  });
}
