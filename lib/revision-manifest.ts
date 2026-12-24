// Claude (#153): pure manuscript revision snapshot manifest validator and comparison helper over
// supplied revisions. Each entry names an explicit resource kind, an opaque stable id, its own
// version and its parent version, and carries text that is kept exactly as given (no trimming or
// normalization, so Hebrew points, Greek accents and direction marks survive). Nothing is restored,
// stored or fetched; this only checks a manifest and compares two of them.

export const REVISION_KINDS = ["chapter", "section", "front-matter", "back-matter", "footnote-set"] as const;
export type RevisionKind = (typeof REVISION_KINDS)[number];
export type RevisionEntryInput = { kind: RevisionKind; id: string; version: number; parent: number | null; text: string };
export type RevisionEntry = RevisionEntryInput;
export type RevisionIssueCode =
  | "invalid-entry" | "invalid-kind" | "invalid-id" | "invalid-version" | "invalid-parent" | "invalid-text"
  | "duplicate-revision" | "same-version-conflict" | "kind-changed" | "missing-parent" | "too-many-entries";
export type RevisionIssue = { index: number; code: RevisionIssueCode };
export type RevisionManifestResult = { entries: RevisionEntry[]; issues: RevisionIssue[] };
export type RevisionChange = "added" | "removed" | "changed" | "unchanged";
export type RevisionComparison = {
  kind: RevisionKind;
  id: string;
  change: RevisionChange;
  before: { version: number; text: string } | null;
  after: { version: number; text: string } | null;
  // Text differs only by canonical equivalence (same text after NFC, different code points).
  canonicallyEquivalent: boolean;
};

export const MAX_REVISION_ENTRIES = 5000;
export const MAX_REVISION_TEXT = 200000;
const MAX_ID = 128;
const kindRank = new Map<string, number>(REVISION_KINDS.map((k, i) => [k, i]));
// C0/C1 controls (tab, newline and carriage return are fine in text, never in ids).
const ID_FORBIDDEN = /[\u0000-\u001f\u007F-\u009f\u2028\u2029\u202A-\u202E\u2066-\u2069\uFEFF]/u;
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const positiveInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 1_000_000;

export function validateRevisionManifest(input: unknown): RevisionManifestResult {
  const entries: RevisionEntry[] = [];
  const issues: RevisionIssue[] = [];
  if (!Array.isArray(input)) return { entries, issues: [{ index: -1, code: "invalid-entry" }] };
  const seen = new Map<string, RevisionEntry>();
  const kinds = new Map<string, RevisionKind>();
  const pending: { index: number; entry: RevisionEntry }[] = [];

  input.forEach((raw, index) => {
    if (index >= MAX_REVISION_ENTRIES) { if (index === MAX_REVISION_ENTRIES) issues.push({ index, code: "too-many-entries" }); return; }
    const bad = (code: RevisionIssueCode) => { issues.push({ index, code }); };
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) { bad("invalid-entry"); return; }
    const r = raw as Partial<RevisionEntryInput>;
    const before = issues.length;
    if (typeof r.kind !== "string" || !kindRank.has(r.kind)) bad("invalid-kind");
    // Ids are opaque: compared exactly, never case-folded or normalized.
    if (typeof r.id !== "string" || r.id === "" || Array.from(r.id).length > MAX_ID || ID_FORBIDDEN.test(r.id)) bad("invalid-id");
    if (!positiveInt(r.version)) bad("invalid-version");
    if (r.parent !== null && !positiveInt(r.parent)) bad("invalid-parent");
    else if (positiveInt(r.parent) && positiveInt(r.version) && r.parent >= r.version) bad("invalid-parent");
    if (typeof r.text !== "string" || r.text.length > MAX_REVISION_TEXT) bad("invalid-text");
    if (issues.length > before) return;
    const entry: RevisionEntry = { kind: r.kind as RevisionKind, id: r.id as string, version: r.version as number, parent: r.parent as number | null, text: r.text as string };

    const key = JSON.stringify([entry.id, entry.version]);
    const existing = seen.get(key);
    if (existing) {
      bad(existing.kind === entry.kind && existing.parent === entry.parent && existing.text === entry.text ? "duplicate-revision" : "same-version-conflict");
      return;
    }
    const kind = kinds.get(entry.id);
    if (kind !== undefined && kind !== entry.kind) { bad("kind-changed"); return; }
    kinds.set(entry.id, entry.kind); seen.set(key, entry);
    pending.push({ index, entry });
  });

  // Parents are judged against everything accepted, so the order entries arrive in never matters.
  // Version 1 is the root; any later version must name a parent that exists for the same id.
  for (const { index, entry } of pending) {
    const rootOk = entry.version === 1; // a version-1 entry always has a null parent (parent < version)
    const parentOk = entry.parent !== null && seen.has(JSON.stringify([entry.id, entry.parent]));
    if (!rootOk && !parentOk) issues.push({ index, code: "missing-parent" }); else entries.push(entry);
  }
  entries.sort((a, b) => kindRank.get(a.kind)! - kindRank.get(b.kind)! || cmp(a.id, b.id) || a.version - b.version);
  issues.sort((a, b) => a.index - b.index);
  return { entries, issues };
}

function latest(entries: readonly RevisionEntry[]): Map<string, RevisionEntry> {
  const out = new Map<string, RevisionEntry>();
  for (const e of entries) { const cur = out.get(e.id); if (!cur || e.version > cur.version) out.set(e.id, e); }
  return out;
}

// Compares the newest revision of every resource in two manifests. Invalid entries are left out and
// reported; only exact text equality counts as unchanged.
export function compareRevisionManifests(before: unknown, after: unknown): { changes: RevisionComparison[]; issues: { side: "before" | "after"; index: number; code: RevisionIssueCode }[] } {
  const a = validateRevisionManifest(before), b = validateRevisionManifest(after);
  const issues = [...a.issues.map(i => ({ side: "before" as const, ...i })), ...b.issues.map(i => ({ side: "after" as const, ...i }))];
  const left = latest(a.entries), right = latest(b.entries);
  const changes: RevisionComparison[] = [];
  for (const id of new Set([...left.keys(), ...right.keys()])) {
    const l = left.get(id), r = right.get(id);
    const e = (l ?? r)!;
    const change: RevisionChange = !l ? "added" : !r ? "removed" : l.text === r.text && l.version === r.version ? "unchanged" : "changed";
    changes.push({
      kind: e.kind, id, change,
      before: l ? { version: l.version, text: l.text } : null, after: r ? { version: r.version, text: r.text } : null,
      canonicallyEquivalent: !!l && !!r && l.text !== r.text && l.text.normalize("NFC") === r.text.normalize("NFC"),
    });
  }
  changes.sort((x, y) => kindRank.get(x.kind)! - kindRank.get(y.kind)! || cmp(x.id, y.id));
  return { changes, issues };
}
