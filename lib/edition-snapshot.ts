// Claude (#201): first slice of published edition versioning, a deterministic edition-metadata
// snapshot contract. It works only on an explicitly printable manifest the caller supplies.
// It has no database, storage or publication step and never sees manuscript content,
// author ids or live version records: only the printed metadata fields the export already
// defines (`EXPORT_FIELDS`), in that fixed order, for a validated edition number.

import { EXPORT_FIELDS, type ExportFields } from "./project-export-options";

export type EditionField = typeof EXPORT_FIELDS[number];

export type EditionManifest = {
  // 1-based edition number as printed, for example 2 for "Second edition".
  editionNumber: number;
  // Candidate metadata. Only keys also listed in `printable` can enter a snapshot.
  metadata: Partial<Record<EditionField, string>>;
  // The fields the person has explicitly chosen to print.
  printable: readonly EditionField[];
};

export type EditionSnapshot = {
  readonly editionNumber: number;
  // Non-blank printable fields in `EXPORT_FIELDS` order, values trimmed and otherwise unchanged.
  readonly metadata: readonly (readonly [EditionField, string])[];
};

export type EditionIssueCode =
  | "invalid-manifest" | "invalid-edition-number" | "invalid-printable" | "unknown-printable-field"
  | "duplicate-printable-field" | "unknown-metadata-field" | "invalid-value" | "control-characters" | "too-long" | "missing-title";
export type EditionIssue = { code: EditionIssueCode; field?: EditionField };
export type EditionSnapshotResult = {
  ok: boolean;
  snapshot: EditionSnapshot | null;
  issues: EditionIssue[];
  // How many supplied metadata values were left out because they were not marked printable.
  withheld: number;
};

export const MAX_EDITION_NUMBER = 9999;
// Same limits the export settings already enforce.
const maxLength = (field: EditionField) => (field === "rights" ? 2000 : 250);
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/u;
const known = new Set<string>(EXPORT_FIELDS);

export function createEditionSnapshot(manifest: unknown): EditionSnapshotResult {
  const issues: EditionIssue[] = [];
  const fail = (code: EditionIssueCode, field?: EditionField) => { issues.push(field ? { code, field } : { code }); };
  const done = (snapshot: EditionSnapshot | null, withheld = 0): EditionSnapshotResult => ({ ok: !issues.length && snapshot !== null, snapshot: issues.length ? null : snapshot, issues, withheld });
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) { fail("invalid-manifest"); return done(null); }
  const m = manifest as Record<string, unknown>;

  const number = m.editionNumber;
  if (typeof number !== "number" || !Number.isInteger(number) || number < 1 || number > MAX_EDITION_NUMBER) fail("invalid-edition-number");

  const printable = new Set<EditionField>();
  // Without a usable printable list nothing can be judged, so stop here.
  if (!Array.isArray(m.printable)) { fail("invalid-printable"); return done(null); }
  for (const key of m.printable) {
    if (typeof key !== "string" || !known.has(key)) fail("unknown-printable-field");
    else if (printable.has(key as EditionField)) fail("duplicate-printable-field", key as EditionField);
    else printable.add(key as EditionField);
  }

  const metadata = m.metadata && typeof m.metadata === "object" && !Array.isArray(m.metadata) ? m.metadata as Record<string, unknown> : null;
  if (!metadata) fail("invalid-manifest");

  const entries: [EditionField, string][] = [];
  let withheld = 0;
  if (metadata) {
    // Anything outside the printed field set (ids, notes, content) is refused, never carried.
    if (Object.keys(metadata).some(key => !known.has(key))) fail("unknown-metadata-field");
    for (const field of EXPORT_FIELDS) {
      const value = metadata[field];
      if (value === undefined) continue;
      if (!printable.has(field)) { withheld++; continue; }
      if (typeof value !== "string") { fail("invalid-value", field); continue; }
      if (CONTROL.test(value)) { fail("control-characters", field); continue; }
      const text = value.trim();
      if (text.length > maxLength(field)) { fail("too-long", field); continue; }
      if (text) entries.push([field, text]);
    }
    if (!entries.some(([field]) => field === "title") && !issues.some(i => i.field === "title")) fail("missing-title", "title");
  }
  if (issues.length) return done(null, withheld);
  const snapshot: EditionSnapshot = Object.freeze({
    editionNumber: number as number,
    metadata: Object.freeze(entries.map(entry => Object.freeze(entry))),
  });
  return done(snapshot, withheld);
}

// Canonical text form: identical snapshots always give identical strings, so two editions can be
// compared or fingerprinted by a later slice without depending on object key order.
export function editionSnapshotJson(snapshot: EditionSnapshot): string {
  return JSON.stringify({ editionNumber: snapshot.editionNumber, metadata: snapshot.metadata });
}

// Fields that differ between two snapshots, in `EXPORT_FIELDS` order, plus whether the number changed.
export function editionSnapshotChanges(before: EditionSnapshot, after: EditionSnapshot): { numberChanged: boolean; fields: EditionField[] } {
  const a = new Map<EditionField, string>(before.metadata);
  const b = new Map<EditionField, string>(after.metadata);
  return {
    numberChanged: before.editionNumber !== after.editionNumber,
    fields: EXPORT_FIELDS.filter(field => a.get(field) !== b.get(field)),
  };
}

export type { ExportFields };
