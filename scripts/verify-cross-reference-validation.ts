import assert from "node:assert/strict";
import { validateCrossReferences } from "../lib/cross-reference-validation";

const counts = { Gen: 50, Exod: 40, Ps: 150 };
const run = (records: unknown) => validateCrossReferences(records, { chapterCounts: counts });
const codes = (records: unknown) => run(records).issues.map(i => `${i.record}:${i.code}${i.side ? `:${i.side}` : ""}`);

// Valid directed record: anchors come from the shared parser, keys are canonical.
let out = run([{ from: "Gen 1:1", to: "Exod 3:14" }]);
assert.deepEqual(out.issues, []);
assert.deepEqual(out.edges, [{ record: 0, from: { osis: "Gen", chapter: 1, verseStart: 1, verseEnd: 1, key: "Gen 1:1-1" }, to: { osis: "Exod", chapter: 3, verseStart: 14, verseEnd: 14, key: "Exod 3:14-14" }}]);
// Alias spellings of one anchor resolve to the same key (so duplicates are caught across spellings).
assert.deepEqual(run([{ from: "Genesis 1:1", to: "Exod 3:14" }]).edges[0].from.key, "Gen 1:1-1");
// Ranges.
out = run([{ from: "Gen 1:1-3", to: "Ps 8:3" }]);
assert.deepEqual([out.edges[0].from.verseStart, out.edges[0].from.verseEnd, out.edges[0].from.key], [1, 3, "Gen 1:1-3"]);

// Direction: a directed record is one edge; its reverse is a different, valid edge; bidirectional gives both.
out = run([{ from: "Gen 1:1", to: "Ps 8:3" }, { from: "Ps 8:3", to: "Gen 1:1" }]);
assert.deepEqual(out.issues, []);
assert.equal(out.edges.length, 2);
assert.deepEqual([out.edges[0].from.osis, out.edges[1].from.osis], ["Gen", "Ps"]);
out = run([{ from: "Gen 1:1", to: "Ps 8:3", bidirectional: true }]);
assert.deepEqual(out.edges.map(e => `${e.from.key}>${e.to.key}`), ["Gen 1:1-1>Ps 8:3-3", "Ps 8:3-3>Gen 1:1-1"]);
assert.deepEqual(out.edges.map(e => e.record), [0, 0]);
assert.deepEqual(run([{ from: "Gen 1:1", to: "Ps 8:3", bidirectional: false }]).edges.length, 1);
assert.deepEqual(codes([{ from: "Gen 1:1", to: "Ps 8:3", bidirectional: "yes" }]), ["0:invalid-direction"]);

// Duplicate pairs: exact, alias spelling, reverse of a bidirectional record, and bidirectional over a directed edge.
assert.deepEqual(codes([{ from: "Gen 1:1", to: "Ps 8:3" }, { from: "Genesis 1:1", to: "Psalms 8:3" }]), ["1:duplicate-pair"]);
assert.deepEqual(codes([{ from: "Gen 1:1", to: "Ps 8:3", bidirectional: true }, { from: "Ps 8:3", to: "Gen 1:1" }]), ["1:duplicate-pair"]);
assert.deepEqual(codes([{ from: "Gen 1:1", to: "Ps 8:3" }, { from: "Ps 8:3", to: "Gen 1:1", bidirectional: true }]), ["1:duplicate-pair"]);
assert.equal(run([{ from: "Gen 1:1", to: "Ps 8:3" }, { from: "Gen 1:1", to: "Ps 8:4" }]).edges.length, 2);
assert.equal(run([{ from: "Gen 1:1", to: "Ps 8:3" }, { from: "Gen 1:1-2", to: "Ps 8:3" }]).edges.length, 2);
// A rejected duplicate adds no edges.
assert.equal(run([{ from: "Gen 1:1", to: "Ps 8:3" }, { from: "Gen 1:1", to: "Ps 8:3", bidirectional: true }]).edges.length, 1);

// Self reference.
assert.deepEqual(codes([{ from: "Gen 1:1", to: "Genesis 1:1" }]), ["0:self-reference"]);
assert.deepEqual(codes([{ from: "Gen 1:1-2", to: "Gen 1:1" }]), []);

// Invalid anchors, each side reported.
for (const bad of ["", "Foo 1:1", "Gen 1:1-2:3", "Gen 1:0", 7, null, undefined]) {
  assert.deepEqual(codes([{ from: bad, to: "Gen 1:1" }]), ["0:invalid-anchor:from"], String(bad));
  assert.deepEqual(codes([{ from: "Gen 1:1", to: bad }]), ["0:invalid-anchor:to"], String(bad));
}
assert.deepEqual(codes([{ from: "Nope", to: "Gone" }]), ["0:invalid-anchor:from", "0:invalid-anchor:to"]);
// Only verse-level anchors are cross-reference targets.
assert.deepEqual(codes([{ from: "Gen", to: "Gen 1" }]), ["0:anchor-not-verse:from", "0:anchor-not-verse:to"]);
// Chapter bounds come from the importer's counts.
assert.deepEqual(codes([{ from: "Gen 51:1", to: "Gen 50:1" }]), ["0:chapter-out-of-range:from"]);
assert.deepEqual(codes([{ from: "Gen 50:1", to: "Exod 40:1" }]), []);
assert.deepEqual(codes([{ from: "Exod 41:1", to: "Gen 1:1" }]), ["0:chapter-out-of-range:from"]);
assert.deepEqual(codes([{ from: "Lev 1:1", to: "Gen 1:1" }]), ["0:chapter-out-of-range:from"]);
assert.deepEqual(validateCrossReferences([{ from: "Gen 99:1", to: "Gen 1:1" }]).issues, []);
assert.deepEqual(validateCrossReferences([{ from: "Gen 0:1", to: "Gen 1:1" }]).issues.map(i => i.code), ["invalid-anchor"]);
assert.deepEqual(validateCrossReferences([{ from: "Gen 1:1", to: "Gen 1:2" }], { chapterCounts: Object.create({ Gen: 50 }) }).issues.map(i => i.code), ["chapter-out-of-range", "chapter-out-of-range"]);
// Reversed verse ranges are rejected even though the shared parser clamps them.
assert.deepEqual(codes([{ from: "Gen 1:3-1", to: "Gen 2:1" }]), ["0:reversed-range:from"]);
assert.deepEqual(codes([{ from: "Gen 1:3-3", to: "Gen 2:1-2" }]), []);

// Records and containers.
assert.deepEqual(validateCrossReferences("x").issues, [{ record: -1, code: "invalid-record" }]);
assert.deepEqual(codes([null, 5, [], "Gen 1:1", { from: "Gen 1:1", to: "Gen 1:2" }]), ["0:invalid-record", "1:invalid-record", "2:invalid-record", "3:invalid-record"]);
assert.deepEqual(run([]), { edges: [], issues: [] });
// Valid records keep their position; bad ones are skipped without shifting record numbers.
out = run([{ from: "Gen 1:1", to: "Gen 1:2" }, { from: "bad", to: "Gen 1:2" }, { from: "Gen 1:3", to: "Gen 1:4" }]);
assert.deepEqual(out.edges.map(e => e.record), [0, 2]);
assert.deepEqual(out.issues.map(i => i.record), [1]);

// Issues never echo the input, and the input is not mutated.
assert.ok(!JSON.stringify(run([{ from: "SECRET-TEXT", to: "Gen 1:1" }]).issues).includes("SECRET"));
const input = [{ from: "Gen 1:1", to: "Ps 8:3", bidirectional: true }]; const snap = JSON.stringify(input);
run(input); assert.equal(JSON.stringify(input), snap);

console.log("cross-reference validation verified");
