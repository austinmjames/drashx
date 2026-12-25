// Claude (#153): pure dry-run planner for restoring historical manuscript revisions, on supplied
// synthetic manifests. It writes, restores, stores and fetches nothing. A restore is only ever
// planned as a NEW version on top of the current one, so nothing is overwritten. Every selection
// must pass or the whole request is refused with a code. Refusals never carry manuscript text.
import { createHash } from "node:crypto";
import { validateRevisionManifest, type RevisionEntry, type RevisionKind } from "./revision-manifest";

export const MAX_SELECTIONS = 500;
const MAX_VERSION = 1_000_000;

export type RestoreRequest = {
  actor: { id: unknown; authenticated: unknown };
  // Current permission, as verified by the caller at the time of the request.
  permission: { actorId: unknown; projectId: unknown; resources: unknown };
  // The history must say which project it belongs to and that the project owns that source.
  history: { projectId: unknown; ownedByProject: unknown; entries: unknown };
  projectId: unknown;
  selections: unknown;
};
export type RestoreSelection = { kind: RevisionKind; id: string; version: number; expectedCurrent: { version: number; digest: string } };

export type RefusalCode =
  | "invalid-request" | "unknown-actor" | "project-mismatch" | "permission-denied" | "source-not-owned"
  | "invalid-history" | "duplicate-selection" | "invalid-digest" | "resource-mismatch" | "missing-history"
  | "stale-current" | "version-limit";
export type RestoreStep = {
  kind: RevisionKind; id: string; action: "restore" | "unchanged";
  currentVersion: number; currentDigest: string; selectedVersion: number;
  // Present only for "restore": the new revision a later, separate write would create.
  next: { version: number; parent: number; text: string; digest: string } | null;
};
export type RestorePlan =
  | { ok: true; projectId: string; steps: RestoreStep[] }
  // `selection` is the position of the refused selection, or null when the whole request is refused.
  | { ok: false; code: RefusalCode; selection: number | null };

// Digest of the exact UTF-8 bytes. No trimming or normalization.
export function revisionDigest(text: string): string {
  return "sha256:" + createHash("sha256").update(text, "utf8").digest("hex");
}

const text = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;
const version = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_VERSION;
const refuse = (code: RefusalCode, selection: number | null = null): RestorePlan => ({ ok: false, code, selection });
const resourceKey = (kind: unknown, id: unknown) => JSON.stringify([kind, id]);

export function planRevisionRestore(request: RestoreRequest): RestorePlan {
  const { actor, permission, history, projectId, selections } = request ?? ({} as RestoreRequest);
  if (!actor || !permission || !history || !text(projectId) || !Array.isArray(selections) || !selections.length || selections.length > MAX_SELECTIONS) return refuse("invalid-request");
  if (!text(actor.id) || actor.authenticated !== true || permission.actorId !== actor.id) return refuse("unknown-actor");
  if (permission.projectId !== projectId || history.projectId !== projectId) return refuse("project-mismatch");
  if (!Array.isArray(permission.resources)) return refuse("permission-denied");
  if (history.ownedByProject !== true) return refuse("source-not-owned");

  const manifest = validateRevisionManifest(history.entries);
  // Any doubtful entry makes the history untrustworthy. Never plan from a partial history.
  if (manifest.issues.length) return refuse("invalid-history");
  // Lone surrogates have no exact UTF-8 bytes, so their digest could collide.
  if (manifest.entries.some(entry => /\p{Surrogate}/u.test(entry.text))) return refuse("invalid-history");

  const allowed = new Set((permission.resources as { kind?: unknown; id?: unknown }[]).map(r => resourceKey(r?.kind, r?.id)));
  const byId = new Map<string, RevisionEntry[]>();
  for (const entry of manifest.entries) byId.set(entry.id, [...(byId.get(entry.id) ?? []), entry]);

  const seen = new Set<string>();
  const steps: RestoreStep[] = [];
  for (let index = 0; index < selections.length; index++) {
    const s = selections[index] as RestoreSelection;
    if (!s || !text(s.kind) || !text(s.id) || !version(s.version) || !s.expectedCurrent || !version(s.expectedCurrent.version)) return refuse("invalid-request", index);
    if (typeof s.expectedCurrent.digest !== "string" || !/^sha256:[0-9a-f]{64}$/.test(s.expectedCurrent.digest)) return refuse("invalid-digest", index);
    // Ids are unique per resource in a valid manifest, so one id may be selected once.
    if (seen.has(s.id)) return refuse("duplicate-selection", index);
    seen.add(s.id);
    if (!allowed.has(resourceKey(s.kind, s.id))) return refuse("permission-denied", index);
    const revisions = byId.get(s.id);
    if (!revisions) return refuse("missing-history", index);
    if (revisions[0].kind !== s.kind) return refuse("resource-mismatch", index);
    const current = revisions.reduce((a, b) => (b.version > a.version ? b : a));
    const currentDigest = revisionDigest(current.text);
    if (current.version !== s.expectedCurrent.version || currentDigest !== s.expectedCurrent.digest) return refuse("stale-current", index);
    const selected = revisions.find(r => r.version === s.version);
    if (!selected) return refuse("missing-history", index);
    const unchanged = selected.text === current.text;
    if (!unchanged && current.version >= MAX_VERSION) return refuse("version-limit", index);
    steps.push({
      kind: current.kind, id: current.id, action: unchanged ? "unchanged" : "restore",
      currentVersion: current.version, currentDigest, selectedVersion: selected.version,
      next: unchanged ? null : { version: current.version + 1, parent: current.version, text: selected.text, digest: revisionDigest(selected.text) },
    });
  }
  // Steps keep the caller's selection order.
  return { ok: true, projectId, steps };
}
