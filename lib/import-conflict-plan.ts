// Claude (#280): pure conflict-order planner for "Copy your own writing into a new project".
// Works only on supplied synthetic records that already carry their ownership and source-access
// facts. It reads no real work, infers no authorship, copies nothing, stores nothing and syncs
// nothing. Ambiguity is held, never guessed. Legal, snapshot and former-project gates stay with
// the callers that supply the facts. Separate from the CSV import (#444).

export type ImportCandidate = {
  // Opaque record id. A repeated import of the same record carries the same id.
  recordId: unknown;
  projectId: unknown;
  // Canonical verse id (an opaque string, so Hebrew and Greek numbering is untouched).
  verseId: unknown;
  // "own" is eligible. "other" is not the user's. "joint" and "unknown" fail closed.
  authorship: unknown;
  // Fixture-supplied: "allowed" is eligible; "denied" and "unknown" are never copied.
  sourceAccess: unknown;
};

export type ExcludedReason =
  | "invalid-record" | "duplicate" | "ambiguous-identity" | "not-selected"
  | "denied-source" | "unknown-source" | "not-owned" | "ambiguous-authorship";
export type HeldReason = "same-project-conflict" | "ambiguous-identity";
export type Alternative = { recordId: string; projectId: string };
export type VersePlan =
  | { verseId: string; status: "selected"; recordId: string; projectId: string; alternatives: Alternative[]; overridden: boolean }
  | { verseId: string; status: "held"; reason: HeldReason; alternatives: Alternative[] }
  | { verseId: string; status: "none"; reason: "no-eligible-source"; alternatives: [] };
export type ImportPlan =
  | { ok: false; error: "invalid-selection" }
  | {
    ok: true;
    selection: string[];
    verses: VersePlan[];
    excluded: { recordId: string | null; reason: ExcludedReason }[];
    rejectedOverrides: { verseId: string; reason: "not-eligible" | "ambiguous-identity" }[];
    counts: { selected: number; held: number; none: number };
  };

const text = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;
const AUTHORSHIP = ["own", "other", "joint", "unknown"];
const ACCESS = ["allowed", "denied", "unknown"];

type Good = { recordId: string; projectId: string; verseId: string; authorship: string; sourceAccess: string };
const same = (a: Good, b: Good) => a.projectId === b.projectId && a.verseId === b.verseId && a.authorship === b.authorship && a.sourceAccess === b.sourceAccess;

// `selection` is the user's visible, editable project order. `overrides` maps a verse id to the
// record the user chose for it; only an eligible candidate for that verse can win.
export function planImportConflicts(
  selection: readonly unknown[],
  candidates: readonly ImportCandidate[],
  overrides: Readonly<Record<string, unknown>> = {},
): ImportPlan {
  if (!Array.isArray(selection) || !selection.length || !selection.every(text)) return { ok: false, error: "invalid-selection" };
  const order = new Map<string, number>();
  for (const id of selection as string[]) if (!order.has(id)) order.set(id, order.size);

  const excluded: { recordId: string | null; reason: ExcludedReason }[] = [];
  const seen = new Map<string, Good>();
  const clashing = new Set<string>();
  const good: Good[] = [];
  const verseOrder: string[] = [];
  const heldVerses = new Set<string>();
  const touch = (verseId: string) => { if (!verseOrder.includes(verseId)) verseOrder.push(verseId); };

  for (const raw of candidates) {
    if (!raw || !text(raw.recordId) || !text(raw.projectId) || !text(raw.verseId) || !AUTHORSHIP.includes(raw.authorship as string) || !ACCESS.includes(raw.sourceAccess as string)) {
      excluded.push({ recordId: raw && text(raw.recordId) ? raw.recordId : null, reason: "invalid-record" });
      continue;
    }
    const record = raw as Good;
    const earlier = seen.get(record.recordId);
    if (earlier && same(earlier, record)) { excluded.push({ recordId: record.recordId, reason: "duplicate" }); continue; }
    if (earlier) clashing.add(record.recordId);
    else seen.set(record.recordId, record);
    good.push(record);
  }

  const eligible = new Map<string, Good[]>();
  for (const record of good) {
    if (!order.has(record.projectId)) { excluded.push({ recordId: record.recordId, reason: "not-selected" }); continue; }
    touch(record.verseId);
    if (clashing.has(record.recordId)) { excluded.push({ recordId: record.recordId, reason: "ambiguous-identity" }); heldVerses.add(record.verseId); continue; }
    const reason: ExcludedReason | null =
      record.sourceAccess === "denied" ? "denied-source" : record.sourceAccess === "unknown" ? "unknown-source" :
      record.authorship === "other" ? "not-owned" : record.authorship !== "own" ? "ambiguous-authorship" : null;
    if (reason) { excluded.push({ recordId: record.recordId, reason }); continue; }
    eligible.set(record.verseId, [...(eligible.get(record.verseId) ?? []), record]);
  }

  const rank = (a: Good, b: Good) => order.get(a.projectId)! - order.get(b.projectId)! || (a.recordId < b.recordId ? -1 : a.recordId > b.recordId ? 1 : 0);
  const rejectedOverrides: { verseId: string; reason: "not-eligible" | "ambiguous-identity" }[] = [];
  const verses: VersePlan[] = [];
  for (const verseId of verseOrder) {
    const options = [...(eligible.get(verseId) ?? [])].sort(rank);
    const alt = (records: Good[]): Alternative[] => records.map(r => ({ recordId: r.recordId, projectId: r.projectId }));
    const wanted = Object.hasOwn(overrides, verseId) ? overrides[verseId] : undefined;
    const choice = wanted === undefined ? undefined : options.find(r => r.recordId === wanted);
    if (wanted !== undefined && heldVerses.has(verseId)) rejectedOverrides.push({ verseId, reason: "ambiguous-identity" });
    else if (wanted !== undefined && !choice) rejectedOverrides.push({ verseId, reason: "not-eligible" });
    if (heldVerses.has(verseId)) { verses.push({ verseId, status: "held", reason: "ambiguous-identity", alternatives: alt(options) }); continue; }
    if (!options.length) { verses.push({ verseId, status: "none", reason: "no-eligible-source", alternatives: [] }); continue; }
    if (choice) { verses.push({ verseId, status: "selected", recordId: choice.recordId, projectId: choice.projectId, alternatives: alt(options.filter(r => r !== choice)), overridden: true }); continue; }
    const first = options[0];
    // Two eligible records from the same top project are a real conflict: hold, do not pick one.
    if (options.filter(r => r.projectId === first.projectId).length > 1) { verses.push({ verseId, status: "held", reason: "same-project-conflict", alternatives: alt(options) }); continue; }
    verses.push({ verseId, status: "selected", recordId: first.recordId, projectId: first.projectId, alternatives: alt(options.slice(1)), overridden: false });
  }
  const count = (status: VersePlan["status"]) => verses.filter(v => v.status === status).length;
  return { ok: true, selection: [...order.keys()], verses, excluded, rejectedOverrides, counts: { selected: count("selected"), held: count("held"), none: count("none") } };
}
