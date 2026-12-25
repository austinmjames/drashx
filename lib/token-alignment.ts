// Claude (#187): pure validator for word-by-word alignment fixtures. A fixture lists source and
// target tokens and explicit links between inclusive token ranges. Nothing is aligned
// automatically, no editor, manuscript or external API is involved, and token text is passed
// through exactly as given (no normalization, trimming or reordering), so Hebrew, Greek and other
// bidirectional content, direction marks and combining marks survive untouched.

export type TokenRange = { start: number; end: number };
export type AlignmentLinkInput = { id: string; source: TokenRange[]; target: TokenRange[] };
export type AlignmentDirection = "ltr" | "rtl" | "auto";
export type AlignmentFixtureInput = {
  sourceTokens: string[]; targetTokens: string[]; links: AlignmentLinkInput[];
  sourceDirection?: AlignmentDirection; targetDirection?: AlignmentDirection;
};
export type AlignmentKind = "one-to-one" | "many-to-one" | "one-to-many" | "many-to-many";
export type AlignmentLink = { id: string; source: TokenRange[]; target: TokenRange[]; kind: AlignmentKind };
export type AlignmentSide = "source" | "target";
export type AlignmentIssueCode =
  | "invalid-fixture" | "invalid-tokens" | "invalid-direction" | "invalid-link" | "invalid-id" | "duplicate-id" | "missing-endpoint"
  | "invalid-range" | "out-of-range" | "overlapping-ranges" | "overlaps-other-link" | "too-many-links";
export type AlignmentIssue = { code: AlignmentIssueCode; link?: number; side?: AlignmentSide };
export type AlignmentValidation = {
  sourceTokens: string[]; targetTokens: string[]; sourceDirection: AlignmentDirection; targetDirection: AlignmentDirection;
  links: AlignmentLink[];
  // Token indexes no accepted link covers, ascending.
  unaligned: { source: number[]; target: number[] };
  issues: AlignmentIssue[];
};

export const MAX_ALIGNMENT_TOKENS = 5000;
export const MAX_ALIGNMENT_LINKS = 5000;
const MAX_RANGES = 50;
const ID = /^[a-z0-9][a-z0-9-]{0,63}$/u;
const DIRECTIONS = new Set<string>(["ltr", "rtl", "auto"]);

const tokensOk = (v: unknown): v is string[] => Array.isArray(v) && v.length <= MAX_ALIGNMENT_TOKENS && v.every(t => typeof t === "string" && t !== "");
const isRange = (r: unknown): r is TokenRange =>
  !!r && typeof r === "object" && Number.isInteger((r as TokenRange).start) && Number.isInteger((r as TokenRange).end) && (r as TokenRange).start >= 0 && (r as TokenRange).end >= (r as TokenRange).start;

function kindOf(source: TokenRange[], target: TokenRange[]): AlignmentKind {
  const count = (ranges: TokenRange[]) => ranges.reduce((n, r) => n + r.end - r.start + 1, 0);
  const many = (ranges: TokenRange[]) => count(ranges) > 1;
  return many(source) ? (many(target) ? "many-to-many" : "many-to-one") : many(target) ? "one-to-many" : "one-to-one";
}

export function validateAlignmentFixture(input: unknown): AlignmentValidation {
  const empty: AlignmentValidation = { sourceTokens: [], targetTokens: [], sourceDirection: "auto", targetDirection: "auto", links: [], unaligned: { source: [], target: [] }, issues: [] };
  if (!input || typeof input !== "object" || Array.isArray(input)) return { ...empty, issues: [{ code: "invalid-fixture" }] };
  const f = input as Partial<AlignmentFixtureInput>;
  const issues: AlignmentIssue[] = [];
  if (!tokensOk(f.sourceTokens)) issues.push({ code: "invalid-tokens", side: "source" });
  if (!tokensOk(f.targetTokens)) issues.push({ code: "invalid-tokens", side: "target" });
  for (const side of ["source", "target"] as const) {
    const d = f[`${side}Direction`];
    if (d !== undefined && (typeof d !== "string" || !DIRECTIONS.has(d))) issues.push({ code: "invalid-direction", side });
  }
  if (!Array.isArray(f.links)) issues.push({ code: "invalid-link" });
  if (issues.length) return { ...empty, issues };

  const sourceTokens = [...f.sourceTokens!], targetTokens = [...f.targetTokens!];
  const sizes = { source: sourceTokens.length, target: targetTokens.length };
  const taken = { source: new Array<number>(sizes.source).fill(-1), target: new Array<number>(sizes.target).fill(-1) };
  const links: AlignmentLink[] = [];
  const ids = new Set<string>();

  f.links!.forEach((raw, index) => {
    if (index >= MAX_ALIGNMENT_LINKS) { if (index === MAX_ALIGNMENT_LINKS) issues.push({ code: "too-many-links", link: index }); return; }
    const bad = (code: AlignmentIssueCode, side?: AlignmentSide) => { issues.push(side ? { code, link: index, side } : { code, link: index }); };
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) { bad("invalid-link"); return; }
    const r = raw as Partial<AlignmentLinkInput>;
    const before = issues.length;
    const id = typeof r.id === "string" && ID.test(r.id) ? r.id : null;
    if (!id) bad("invalid-id"); else if (ids.has(id)) bad("duplicate-id");

    const ranges = {} as Record<AlignmentSide, TokenRange[]>;
    for (const side of ["source", "target"] as const) {
      const list = r[side];
      if (list === undefined || list === null || (Array.isArray(list) && list.length === 0)) { bad("missing-endpoint", side); continue; }
      if (!Array.isArray(list) || list.length > MAX_RANGES || !list.every(isRange)) { bad("invalid-range", side); continue; }
      if (list.some(x => x.end >= sizes[side])) { bad("out-of-range", side); continue; }
      const sorted = list.map(x => ({ start: x.start, end: x.end })).sort((a, b) => a.start - b.start);
      // Ranges inside one link may not overlap each other.
      if (sorted.some((x, i) => i > 0 && x.start <= sorted[i - 1].end)) { bad("overlapping-ranges", side); continue; }
      ranges[side] = sorted;
    }
    if (issues.length > before) return;

    // A token belongs to at most one link per side. The first link keeps it.
    for (const side of ["source", "target"] as const) {
      if (ranges[side].some(x => { for (let i = x.start; i <= x.end; i++) if (taken[side][i] !== -1) return true; return false; })) bad("overlaps-other-link", side);
    }
    if (issues.length > before) return;
    for (const side of ["source", "target"] as const) for (const x of ranges[side]) for (let i = x.start; i <= x.end; i++) taken[side][i] = index;
    ids.add(id!);
    links.push({ id: id!, source: ranges.source, target: ranges.target, kind: kindOf(ranges.source, ranges.target) });
  });

  const free = (side: AlignmentSide) => taken[side].flatMap((owner, i) => (owner === -1 ? [i] : []));
  return {
    sourceTokens, targetTokens, sourceDirection: f.sourceDirection ?? "auto", targetDirection: f.targetDirection ?? "auto",
    // Accepted links never share a source token, so first source starts are unique.
    links: links.sort((a, b) => a.source[0].start - b.source[0].start),
    unaligned: { source: free("source"), target: free("target") }, issues,
  };
}
