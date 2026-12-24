// Claude (#153): synthetic checks for the revision-restore dry-run planner.
import { createHash } from "node:crypto";
import { MAX_SELECTIONS, planRevisionRestore, revisionDigest, type RestoreRequest } from "../lib/revision-restore-plan";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const V1 = "בְּרֵאשִׁ֖ית\nἘν ἀρχῇ  \r\nend ";
const V2 = "second";
const V3 = "third";
const rev = (id: string, version: number, text: string, kind = "chapter") => ({ kind, id, version, parent: version === 1 ? null : version - 1, text });
const entries = [rev("c1", 1, V1), rev("c1", 2, V2), rev("c1", 3, V3), rev("f1", 1, "front", "front-matter"), rev("f1", 2, "front two", "front-matter")];
const sel = (id: string, version: number, current: number, currentText: string, kind = "chapter") => ({ kind, id, version, expectedCurrent: { version: current, digest: revisionDigest(currentText) } });
const base = (patch: Partial<RestoreRequest> = {}): RestoreRequest => ({
  actor: { id: "u1", authenticated: true },
  permission: { actorId: "u1", projectId: "p1", resources: [{ kind: "chapter", id: "c1" }, { kind: "front-matter", id: "f1" }, { kind: "chapter", id: "gone" }, { kind: "section", id: "c1" }] },
  history: { projectId: "p1", ownedByProject: true, entries },
  projectId: "p1",
  selections: [sel("c1", 1, 3, V3)],
  ...patch,
});
const code = (request: RestoreRequest) => { const plan = planRevisionRestore(request); return plan.ok ? "ok" : `${plan.code}@${plan.selection}`; };

assert(revisionDigest("a") === "sha256:" + createHash("sha256").update("a").digest("hex"), "digest is sha256 of the bytes");
assert(revisionDigest("\u00e9") !== revisionDigest("e\u0301") && revisionDigest("a") !== revisionDigest("a "), "digest never normalizes or trims");

// Restore is a new version on top of current, text byte for byte.
const plan = planRevisionRestore(base());
assert(plan.ok && plan.steps.length === 1, "plans");
const step = plan.ok ? plan.steps[0] : null!;
assert(step.action === "restore" && step.currentVersion === 3 && step.selectedVersion === 1, "versions");
assert(step.next!.version === 4 && step.next!.parent === 3 && step.next!.text === V1 && step.next!.digest === revisionDigest(V1), "new version on top, exact bytes");
assert(Buffer.from(step.next!.text).equals(Buffer.from(V1)), "byte for byte");

// Ordered resources keep selection order.
const two = planRevisionRestore(base({ selections: [sel("f1", 1, 2, "front two", "front-matter"), sel("c1", 2, 3, V3)] }));
assert(two.ok && two.steps.map(s => s.id).join() === "f1,c1", "selection order is kept");

// Unchanged: selecting current, or an older version with identical text.
const same = planRevisionRestore(base({ selections: [sel("c1", 3, 3, V3)] }));
assert(same.ok && same.steps[0].action === "unchanged" && same.steps[0].next === null, "current version is unchanged");
const revert = planRevisionRestore(base({ history: { projectId: "p1", ownedByProject: true, entries: [rev("c1", 1, "x"), rev("c1", 2, "y"), rev("c1", 3, "x")] }, selections: [sel("c1", 1, 3, "x")] }));
assert(revert.ok && revert.steps[0].action === "unchanged", "identical text is unchanged");

// Highest version is current, whatever order entries arrive in.
assert(code(base({ history: { projectId: "p1", ownedByProject: true, entries: [...entries].reverse() } })) === "ok", "order independent");

// Refusals.
assert(code(base({ selections: [sel("c1", 1, 2, V2)] })) === "stale-current@0", "stale version");
assert(code(base({ selections: [sel("c1", 1, 3, V2)] })) === "stale-current@0", "stale digest");
assert(code(base({ selections: [sel("c1", 1, 2, V3)] })) === "stale-current@0", "stale version with matching digest");
assert(code(base({ selections: [sel("c1", 9, 3, V3)] })) === "missing-history@0", "missing version");
assert(code(base({ selections: [sel("gone", 1, 1, "x")] })) === "missing-history@0", "missing resource");
assert(code(base({ selections: [sel("c1", 1, 3, V3, "section")] })) === "resource-mismatch@0", "wrong kind");
assert(code(base({ selections: [sel("other", 1, 1, "x")] })) === "permission-denied@0", "resource not permitted");
assert(code(base({ selections: [sel("c1", 1, 3, V3), sel("c1", 2, 3, V3)] })) === "duplicate-selection@1", "duplicate selection");
assert(code(base({ selections: [sel("c1", 1, 3, V3), sel("f1", 1, 1, "front", "front-matter")] })) === "stale-current@1", "one bad selection refuses all");
for (const digest of ["", "abc", "sha256:" + "A".repeat(64), "sha256:" + "a".repeat(63), "sha256:" + "a".repeat(65), "md5:" + "a".repeat(64), 5, undefined])
  assert(code(base({ selections: [{ kind: "chapter", id: "c1", version: 1, expectedCurrent: { version: 3, digest } }] })) === "invalid-digest@0", `digest ${String(digest)}`);
for (const actor of [{ id: "", authenticated: true }, { id: "u1", authenticated: false }, { id: "u1", authenticated: "true" }, { id: "u2", authenticated: true }, { id: 1, authenticated: true }])
  assert(code(base({ actor })) === "unknown-actor@null", `actor ${JSON.stringify(actor)}`);
assert(code(base({ projectId: "p2" })) === "project-mismatch@null", "request project");
assert(code(base({ history: { projectId: "p2", ownedByProject: true, entries } })) === "project-mismatch@null", "foreign history");
assert(code(base({ permission: { actorId: "u1", projectId: "p2", resources: [] } })) === "project-mismatch@null", "foreign permission");
assert(code(base({ permission: { actorId: "u1", projectId: "p1", resources: "all" } })) === "permission-denied@null", "resources must be a list");
assert(code(base({ permission: { actorId: "u1", projectId: "p1", resources: [null] } })) === "permission-denied@0", "junk grant allows nothing");
for (const ownedByProject of [false, "true", undefined]) assert(code(base({ history: { projectId: "p1", ownedByProject, entries } })) === "source-not-owned@null", "ownership must be explicit");
for (const bad of [[...entries, rev("c1", 3, "conflict")], [...entries, entries[0]], [rev("c1", 2, "orphan")], "x", [rev("c1", 1, "\uD800")]])
  assert(code(base({ history: { projectId: "p1", ownedByProject: true, entries: bad } })) === "invalid-history@null", "doubtful history");
assert(code(base({ history: { projectId: "p1", ownedByProject: true, entries: [rev("c1", 1, "😀"), rev("c1", 2, "b")] }, selections: [sel("c1", 1, 2, "b")] })) === "ok", "paired surrogates are fine");
for (const request of [undefined, null, {}]) assert(code(request as never) === "invalid-request@null", "missing request");
assert(code(base({ selections: [] })) === "invalid-request@null" && code(base({ selections: "c1" })) === "invalid-request@null", "selections");
assert(code(base({ selections: Array(MAX_SELECTIONS + 1).fill(sel("c1", 1, 3, V3)) })) === "invalid-request@null", "too many selections");
assert(code(base({ selections: Array(MAX_SELECTIONS).fill(sel("c1", 1, 3, V3)) })) === "duplicate-selection@1", "the limit itself is accepted");
for (const s of [null, { ...sel("c1", 1, 3, V3), id: "" }, { ...sel("c1", 1, 3, V3), kind: 2 }, { ...sel("c1", 1, 3, V3), version: 0 }, { ...sel("c1", 1, 3, V3), version: 1.5 }, { ...sel("c1", 1, 3, V3), expectedCurrent: undefined }, sel("c1", 1, 0, V3)])
  assert(code(base({ selections: [s] })) === "invalid-request@0", `selection ${JSON.stringify(s)}`);

// Version ceiling: a restore past it is refused, "unchanged" is still fine.
const top = Array.from({ length: 2 }, (_, i) => ({ kind: "chapter", id: "c1", version: 999_999 + i, parent: i ? 999_999 : 1, text: `t${i}` }));
const ceiling = { projectId: "p1", ownedByProject: true, entries: [rev("c1", 1, "t"), ...top] };
assert(code(base({ history: ceiling, selections: [sel("c1", 1, 1_000_000, "t1")] })) === "version-limit@0", "no version past the ceiling");
assert(code(base({ history: ceiling, selections: [sel("c1", 1_000_000, 1_000_000, "t1")] })) === "ok", "unchanged at the ceiling");

// Refusals carry no text; inputs are not mutated.
assert(!JSON.stringify(planRevisionRestore(base({ selections: [sel("c1", 1, 2, V2)] }))).match(/second|third|ἀρχῇ/), "no manuscript text in refusals");
const frozen = base();
const before = JSON.stringify(frozen);
planRevisionRestore(frozen);
assert(JSON.stringify(frozen) === before, "no mutation");
console.log("revision restore dry-run checks passed");
