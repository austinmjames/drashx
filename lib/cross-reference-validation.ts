// Claude (#171): importer-side validator for explicit cross-references. Pure and read-only: it
// reuses the shared parser in lib/references.ts and never edits it. Each record points from one
// verse-level anchor to another; `bidirectional` records stand for both directions.

import { parseReference } from "@/lib/references";

export type CrossReferenceRecord = { from: string; to: string; bidirectional?: boolean };
export type CrossReferenceAnchor = { osis: string; chapter: number; verseStart: number; verseEnd: number; key: string };
export type CrossReferenceEdge = { from: CrossReferenceAnchor; to: CrossReferenceAnchor; record: number };
export type CrossReferenceIssueCode =
  | "invalid-record" | "invalid-direction" | "invalid-anchor" | "anchor-not-verse" | "chapter-out-of-range"
  | "reversed-range" | "self-reference" | "duplicate-pair";
export type CrossReferenceIssue = { record: number; code: CrossReferenceIssueCode; side?: "from" | "to" };
export type CrossReferenceValidation = { edges: CrossReferenceEdge[]; issues: CrossReferenceIssue[] };

const REVERSED = /(\d+)\s*-\s*(\d+)\s*$/u;

function anchor(raw: unknown, chapterCounts?: Readonly<Record<string, number>>): CrossReferenceAnchor | CrossReferenceIssueCode {
  if (typeof raw !== "string") return "invalid-anchor";
  const ref = parseReference(raw);
  if (!ref) return "invalid-anchor";
  if (ref.chapter === null || ref.verseStart === null) return "anchor-not-verse";
  // The importer supplies chapter counts for its own dataset; the shared parser does not bound chapters.
  const max = chapterCounts && Object.prototype.hasOwnProperty.call(chapterCounts, ref.osis) ? chapterCounts[ref.osis] : undefined;
  if (chapterCounts && (max === undefined || ref.chapter > max)) return "chapter-out-of-range";
  // The shared parser clamps a backwards range (3-1) instead of rejecting it, so check the text.
  const tail = REVERSED.exec(raw);
  if (tail && Number(tail[2]) < Number(tail[1])) return "reversed-range";
  const verseEnd = ref.verseEnd ?? ref.verseStart;
  return { osis: ref.osis, chapter: ref.chapter, verseStart: ref.verseStart, verseEnd, key: `${ref.osis} ${ref.chapter}:${ref.verseStart}-${verseEnd}` };
}

export function validateCrossReferences(records: unknown, options: { chapterCounts?: Readonly<Record<string, number>> } = {}): CrossReferenceValidation {
  const edges: CrossReferenceEdge[] = [];
  const issues: CrossReferenceIssue[] = [];
  if (!Array.isArray(records)) return { edges, issues: [{ record: -1, code: "invalid-record" }] };
  const seen = new Set<string>();

  records.forEach((raw, record) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) { issues.push({ record, code: "invalid-record" }); return; }
    const r = raw as Partial<CrossReferenceRecord>;
    if (r.bidirectional !== undefined && typeof r.bidirectional !== "boolean") { issues.push({ record, code: "invalid-direction" }); return; }
    const from = anchor(r.from, options.chapterCounts);
    const to = anchor(r.to, options.chapterCounts);
    if (typeof from === "string") { issues.push({ record, code: from, side: "from" }); }
    if (typeof to === "string") { issues.push({ record, code: to, side: "to" }); }
    if (typeof from === "string" || typeof to === "string") return;
    if (from.key === to.key) { issues.push({ record, code: "self-reference" }); return; }

    const pending: [CrossReferenceAnchor, CrossReferenceAnchor][] = r.bidirectional ? [[from, to], [to, from]] : [[from, to]];
    if (pending.some(([a, b]) => seen.has(`${a.key}>${b.key}`))) { issues.push({ record, code: "duplicate-pair" }); return; }
    for (const [a, b] of pending) { seen.add(`${a.key}>${b.key}`); edges.push({ from: a, to: b, record }); }
  });
  return { edges, issues };
}
