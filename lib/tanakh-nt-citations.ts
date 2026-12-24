// Claude (#178): validator for fixture-only citation links from a Tanakh passage to a New Testament
// passage. Pure and read-only: anchors come from the shared parser. Each link keeps its attribution
// (who or what says so) and says whether the New Testament text quotes the passage or only alludes
// to it; the two are never merged or inferred. No dataset import, manuscript changes or UI.

import { parseReference } from "@/lib/references";
import { NT_BOOKS, TANAKH_BOOKS } from "@/scripts/catalog";

export const CITATION_KINDS = ["quotation", "allusion"] as const;
export type CitationKind = (typeof CITATION_KINDS)[number];
export type CitationInput = { id: string; tanakh: string; newTestament: string; kind: CitationKind; attribution: string };
export type CitationAnchor = { osis: string; chapter: number; verseStart: number; verseEnd: number; key: string };
export type TanakhNtCitation = { id: string; tanakh: CitationAnchor; newTestament: CitationAnchor; kind: CitationKind; attribution: string };
export type CitationIssueCode =
  | "invalid-record" | "invalid-id" | "duplicate-id" | "invalid-kind" | "missing-source" | "missing-attribution" | "invalid-anchor"
  | "anchor-not-verse" | "reversed-range" | "source-not-tanakh" | "target-not-new-testament" | "swapped-testaments"
  | "duplicate-link" | "conflicting-kind";
export type CitationIssue = { index: number; code: CitationIssueCode; side?: "tanakh" | "newTestament" };
export type CitationResult = { links: TanakhNtCitation[]; issues: CitationIssue[] };

const MAX_TEXT = 300;
const tanakhOrder = new Map<string, number>(TANAKH_BOOKS.map((b, i) => [b.osis, i]));
const ntOrder = new Map<string, number>(NT_BOOKS.map((b, i) => [b.osis, i]));
const kindOrder = new Map<string, number>(CITATION_KINDS.map((k, i) => [k, i]));
const REVERSED = /(\d+)\s*-\s*(\d+)\s*$/u;
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

type Parsed = { anchor: CitationAnchor } | { code: "missing" | "invalid-anchor" | "anchor-not-verse" | "reversed-range" };
function parse(raw: unknown): Parsed {
  if (raw === undefined || raw === null || (typeof raw === "string" && raw.trim() === "")) return { code: "missing" };
  if (typeof raw !== "string") return { code: "invalid-anchor" };
  const ref = parseReference(raw);
  if (!ref) return { code: "invalid-anchor" };
  if (ref.chapter === null || ref.verseStart === null) return { code: "anchor-not-verse" };
  // The shared parser clamps a backwards range instead of rejecting it, so check the text.
  const tail = REVERSED.exec(raw);
  if (tail && Number(tail[2]) < Number(tail[1])) return { code: "reversed-range" };
  const verseEnd = ref.verseEnd ?? ref.verseStart;
  return { anchor: { osis: ref.osis, chapter: ref.chapter, verseStart: ref.verseStart, verseEnd, key: `${ref.osis} ${ref.chapter}:${ref.verseStart}-${verseEnd}` } };
}

export function validateTanakhNtCitations(input: unknown): CitationResult {
  const links: TanakhNtCitation[] = [];
  const issues: CitationIssue[] = [];
  if (!Array.isArray(input)) return { links, issues: [{ index: -1, code: "invalid-record" }] };
  const ids = new Set<string>();
  const pairs = new Map<string, CitationKind>();

  input.forEach((raw, index) => {
    const bad = (code: CitationIssueCode, side?: "tanakh" | "newTestament") => { issues.push(side ? { index, code, side } : { index, code }); };
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) { bad("invalid-record"); return; }
    const r = raw as Partial<CitationInput>;
    const before = issues.length;
    const id = typeof r.id === "string" && r.id.trim() !== "" && r.id.length <= 64 ? r.id : null;
    if (!id) bad("invalid-id"); else if (ids.has(id)) bad("duplicate-id");
    if (typeof r.kind !== "string" || !kindOrder.has(r.kind)) bad("invalid-kind");
    const attribution = typeof r.attribution === "string" ? r.attribution.trim() : "";
    if (attribution === "" || attribution.length > MAX_TEXT) bad("missing-attribution");

    const source = parse(r.tanakh);
    const target = parse(r.newTestament);
    if ("code" in source) bad(source.code === "missing" ? "missing-source" : source.code, "tanakh");
    if ("code" in target) bad(target.code === "missing" ? "invalid-anchor" : target.code, "newTestament");
    if (issues.length > before) return;
    const from = (source as { anchor: CitationAnchor }).anchor;
    const to = (target as { anchor: CitationAnchor }).anchor;

    // Testament scope: the Tanakh side must be Tanakh and the target New Testament.
    const sourceOk = tanakhOrder.has(from.osis);
    const targetOk = ntOrder.has(to.osis);
    if (!sourceOk && !targetOk) { bad("swapped-testaments"); return; }
    if (!sourceOk) bad("source-not-tanakh", "tanakh");
    if (!targetOk) bad("target-not-new-testament", "newTestament");
    if (issues.length > before) return;

    const pair = `${from.key}>${to.key}`;
    const existing = pairs.get(pair);
    if (existing !== undefined) { bad(existing === r.kind ? "duplicate-link" : "conflicting-kind"); return; }
    pairs.set(pair, r.kind as CitationKind);
    ids.add(id!);
    links.push({ id: id!, tanakh: from, newTestament: to, kind: r.kind as CitationKind, attribution });
  });
  return { links: sortCitations(links), issues };
}

const compareIn = (order: Map<string, number>, a: CitationAnchor, b: CitationAnchor) =>
  order.get(a.osis)! - order.get(b.osis)! || a.chapter - b.chapter || a.verseStart - b.verseStart || a.verseEnd - b.verseEnd;

// New Testament order of the citing passage first (that is where a reader meets the link), then the
// Tanakh passage, then quotations before allusions, then id. Input order never matters.
export function sortCitations(links: readonly TanakhNtCitation[]): TanakhNtCitation[] {
  return [...links].sort((a, b) =>
    compareIn(ntOrder, a.newTestament, b.newTestament) || compareIn(tanakhOrder, a.tanakh, b.tanakh) ||
    kindOrder.get(a.kind)! - kindOrder.get(b.kind)! || cmp(a.id, b.id));
}
