import assert from "node:assert/strict";
import { compareRevisionManifests, MAX_REVISION_ENTRIES, MAX_REVISION_TEXT, validateRevisionManifest } from "../lib/revision-manifest";

const e = (id: unknown, version: unknown, parent: unknown, text: unknown = "t", kind: unknown = "chapter") => ({ kind, id, version, parent, text });
const codes = (input: unknown) => validateRevisionManifest(input).issues.map(i => `${i.index}:${i.code}`);

// Valid history: roots, chained parents, branches off an older parent, sorted by kind, id, version.
let out = validateRevisionManifest([e("ch-2", 2, 1), e("ch-2", 1, null), e("ch-1", 1, null), e("ch-2", 3, 2), e("intro", 1, null, "i", "front-matter"), e("ch-2", 4, 2)]);
assert.deepEqual(out.issues, []);
assert.deepEqual(out.entries.map(x => `${x.kind}:${x.id}:${x.version}:${x.parent}`), ["chapter:ch-1:1:null", "chapter:ch-2:1:null", "chapter:ch-2:2:1", "chapter:ch-2:3:2", "chapter:ch-2:4:2", "front-matter:intro:1:null"]);
// Arrival order never matters, including parents that arrive after their children.
const set = [e("a", 3, 2), e("a", 2, 1), e("a", 1, null), e("b", 1, null, "b", "section")];
assert.deepEqual(validateRevisionManifest([...set].reverse()), validateRevisionManifest(set));
assert.deepEqual(validateRevisionManifest(set).issues, []);
assert.deepEqual(validateRevisionManifest([]), { entries: [], issues: [] });
// Kind order: chapter, section, front-matter, back-matter, footnote-set.
assert.deepEqual(validateRevisionManifest(["footnote-set", "back-matter", "front-matter", "section", "chapter"].map((k, i) => e(`id${i}`, 1, null, "t", k))).entries.map(x => x.kind), ["chapter", "section", "front-matter", "back-matter", "footnote-set"]);

// Invalid resource types, ids, versions, parents and text.
assert.deepEqual(codes([{ id: "a", version: 1, parent: null, text: "t" }]), ["0:invalid-kind"]);
assert.deepEqual(codes([{ kind: "chapter", id: "a", version: 1, parent: null }]), ["0:invalid-text"]);
for (const kind of ["verse", "Chapter", "", 5, null]) assert.deepEqual(codes([e("a", 1, null, "t", kind)]), ["0:invalid-kind"], String(kind));
for (const id of ["", 5, null, undefined, "a\u0000b", "a\nb", "a\u202Eb", "a\u007Fb", "a\u0085b", "a\u2028b", "a\u2029b", "\uFEFFa", "x".repeat(129)]) assert.deepEqual(codes([e(id, 1, null)]), ["0:invalid-id"], JSON.stringify(id));
assert.deepEqual(codes([e("x".repeat(128), 1, null)]), []);
assert.deepEqual(codes([e("\u{1F54A}".repeat(128), 1, null)]), []);
assert.deepEqual(codes([e("\u{1F54A}".repeat(129), 1, null)]), ["0:invalid-id"]);
for (const v of [0, -1, 1.5, "1", null, undefined, Number.NaN, 1_000_001]) assert.deepEqual(codes([e("a", v, null)]), ["0:invalid-version"], String(v));
assert.deepEqual(codes([e("a", 1_000_000, 999_999), e("a", 999_999, null)]).includes("0:invalid-version"), false);
for (const p of [0, -1, 1.5, "1", undefined, Number.NaN]) assert.ok(codes([e("a", 3, p)]).includes("0:invalid-parent"), String(p));
assert.deepEqual(codes([e("a", 2, 2)]), ["0:invalid-parent"]);
assert.deepEqual(codes([e("a", 2, 3)]), ["0:invalid-parent"]);
for (const t of [5, null, "x".repeat(MAX_REVISION_TEXT + 1)]) assert.deepEqual(codes([e("a", 1, null, t)]), ["0:invalid-text"], String(t).slice(0, 5));
assert.deepEqual(codes([e("a", 1, null, "")]), []);
assert.deepEqual(codes([e("a", 1, null, "x".repeat(MAX_REVISION_TEXT))]), []);
assert.equal(MAX_REVISION_TEXT, 200000);

// Missing parents: unknown parent version, a later version with no parent, a root that is not version 1.
assert.deepEqual(codes([e("a", 1, null), e("a", 3, 2)]), ["1:missing-parent"]);
assert.deepEqual(codes([e("a", 2, null)]), ["0:missing-parent"]);
assert.deepEqual(codes([e("a", 1, null), e("a", 2, null)]), ["1:missing-parent"]);
assert.deepEqual(codes([e("a", 1, null), e("b", 2, 1)]), ["1:missing-parent"]);
// A parent must belong to the same id, and an entry rejected as a conflict cannot serve as one.
assert.deepEqual(codes([e("a", 1, null), e("b", 2, 1, "t", "chapter")]), ["1:missing-parent"]);
out = validateRevisionManifest([e("a", 1, null, "x"), e("a", 2, 1, "y"), e("a", 2, 1, "z"), e("a", 3, 2, "w")]);
assert.deepEqual(out.issues, [{ index: 2, code: "same-version-conflict" }]);
assert.deepEqual(out.entries.map(x => x.text), ["x", "y", "w"]);
// A child of a missing-parent entry is judged against what was accepted (not the validated set), so it is kept.
out = validateRevisionManifest([e("a", 2, null), e("a", 3, 2)]);
assert.deepEqual(out.issues.map(i => `${i.index}:${i.code}`), ["0:missing-parent"]);
assert.equal(out.entries.length, 1);

// Duplicates and same-version conflicts: identical repeats are duplicates, any difference is a conflict. First wins.
assert.deepEqual(codes([e("a", 1, null, "x"), e("a", 1, null, "x")]), ["1:duplicate-revision"]);
assert.deepEqual(codes([e("a", 1, null, "x"), e("a", 1, null, "y")]), ["1:same-version-conflict"]);
assert.deepEqual(codes([e("a", 1, null, "x"), e("a", 1, null, "x", "section")]), ["1:same-version-conflict"]);
assert.deepEqual(codes([e("a", 1, null), e("a", 2, 1, "x"), e("a", 3, 1, "y"), e("a", 3, 2, "y")]), ["3:same-version-conflict"]);
assert.deepEqual(codes([e("a", 1, null), e("a", 2, 1, "x"), e("a", 2, null, "x")]).includes("2:invalid-parent"), false);
assert.deepEqual(codes([e("a", 1, null), e("A", 1, null)]), []);
assert.deepEqual(validateRevisionManifest([e("a", 1, null, "x"), e("a", 1, null, "y")]).entries.map(x => x.text), ["x"]);
// Text that differs only by canonical equivalence is still a different revision text.
assert.deepEqual(codes([e("a", 1, null, "\u00E9"), e("a", 1, null, "e\u0301")]), ["1:same-version-conflict"]);

out = validateRevisionManifest([e("a", 2, null), e("b", 1, null), e("b", 1, null, "z")]);
assert.deepEqual(out.issues, [{ index: 0, code: "missing-parent" }, { index: 2, code: "same-version-conflict" }]);

// Kind may not change across versions of one id.
assert.deepEqual(codes([e("a", 1, null, "t", "chapter"), e("a", 2, 1, "t", "section")]), ["1:kind-changed"]);
assert.deepEqual(codes([e("a", 1, null, "t", "chapter"), e("a", 1, null, "t", "section")]), ["1:same-version-conflict"]);

// Ids are opaque and Unicode-exact: no case folding, no normalization; text passes through unchanged.
const hebrew = "בְּרֵאשִׁ֖ית \u200Fx\u200E\n\te\u0301 👨\u200D👩";
out = validateRevisionManifest([e("\u05D1\u05B0", 1, null, hebrew), e("Ab", 1, null), e("ab", 1, null), e("e\u0301", 1, null), e("\u00E9", 1, null)]);
assert.deepEqual(out.issues, []);
assert.equal(out.entries.length, 5);
assert.ok(Object.is(out.entries.find(x => x.id === "\u05D1\u05B0")!.text, hebrew));
assert.deepEqual(out.entries.map(x => x.id), ["Ab", "ab", "e\u0301", "\u00E9", "\u05D1\u05B0"]);

// Containers and limits; issues never echo input; input untouched.
assert.deepEqual(validateRevisionManifest("x"), { entries: [], issues: [{ index: -1, code: "invalid-entry" }] });
assert.deepEqual(codes([null, 5, [], "s"]), ["0:invalid-entry", "1:invalid-entry", "2:invalid-entry", "3:invalid-entry"]);
assert.equal(MAX_REVISION_ENTRIES, 5000);
const many = validateRevisionManifest(Array.from({ length: 5003 }, (_, i) => e(`id${i}`, 1, null)));
assert.equal(many.entries.length, 5000);
assert.equal(many.issues.filter(i => i.code === "too-many-entries").length, 1);
assert.ok(!JSON.stringify(validateRevisionManifest([e("SECRET\u0000", 1, null, "SECRET", "SECRET")]).issues).includes("SECRET"));
const raw = [e("a", 2, 1, "y"), e("a", 1, null, "x")]; const snap = JSON.stringify(raw); validateRevisionManifest(raw); assert.equal(JSON.stringify(raw), snap);

// Comparison: newest revision per resource; added, removed, changed, unchanged; sorted by kind then id.
const before = [e("ch1", 1, null, "one"), e("ch1", 2, 1, "one!"), e("ch2", 1, null, "two"), e("gone", 1, null, "bye"), e("intro", 1, null, "hi", "front-matter")];
const after = [e("ch1", 1, null, "one"), e("ch1", 2, 1, "one!"), e("ch2", 1, null, "two"), e("ch2", 2, 1, "two?"), e("new", 1, null, "n", "section"), e("intro", 1, null, "hi", "front-matter")];
let cmp = compareRevisionManifests(before, after);
assert.deepEqual(cmp.issues, []);
assert.deepEqual(cmp.changes.map(c => `${c.kind}:${c.id}:${c.change}`), ["chapter:ch1:unchanged", "chapter:ch2:changed", "chapter:gone:removed", "section:new:added", "front-matter:intro:unchanged"]);
const ch2 = cmp.changes.find(c => c.id === "ch2")!;
assert.deepEqual([ch2.before, ch2.after], [{ version: 1, text: "two" }, { version: 2, text: "two?" }]);
assert.deepEqual([cmp.changes.find(c => c.id === "gone")!.after, cmp.changes.find(c => c.id === "new")!.before], [null, null]);
assert.deepEqual(compareRevisionManifests([], []), { changes: [], issues: [] });
assert.deepEqual(compareRevisionManifests(before, after), compareRevisionManifests([...before].reverse(), [...after].reverse()));
// Same text at a new version is still a change; same version and text is unchanged.
assert.equal(compareRevisionManifests([e("a", 1, null, "x")], [e("a", 1, null, "x"), e("a", 2, 1, "x")]).changes[0].change, "changed");
assert.equal(compareRevisionManifests([e("a", 1, null, "x")], [e("a", 1, null, "x")]).changes[0].change, "unchanged");
// Unicode: exact comparison; canonical equivalents are changed but flagged, other changes are not.
cmp = compareRevisionManifests([e("a", 1, null, "\u00E9")], [e("a", 2, 1, "e\u0301")].map(x => ({ ...x, version: 1, parent: null })));
assert.deepEqual([cmp.changes[0].change, cmp.changes[0].canonicallyEquivalent], ["changed", true]);
cmp = compareRevisionManifests([e("a", 1, null, "e\u0301")], [e("a", 1, null, "\u00E9")]);
assert.deepEqual([cmp.changes[0].change, cmp.changes[0].canonicallyEquivalent], ["changed", true]);
assert.deepEqual(compareRevisionManifests([e("b", 1, null)], [e("a", 1, null)]).changes.map(c => c.id), ["a", "b"]);
cmp = compareRevisionManifests([e("a", 1, null, "בְּ")], [e("a", 1, null, "בָּ")]);
assert.deepEqual([cmp.changes[0].change, cmp.changes[0].canonicallyEquivalent], ["changed", false]);
assert.equal(compareRevisionManifests([e("a", 1, null, "same")], [e("a", 1, null, "same")]).changes[0].canonicallyEquivalent, false);
assert.equal(compareRevisionManifests([e("a", 1, null, "x")], [e("b", 1, null, "x")]).changes.every(c => !c.canonicallyEquivalent), true);
// Invalid entries are left out and reported per side; they never become changes.
cmp = compareRevisionManifests([e("a", 1, null, "x"), e("bad", 9, 3)], [e("a", 1, null, "x"), "junk"]);
assert.deepEqual(cmp.issues, [{ side: "before", index: 1, code: "missing-parent" }, { side: "after", index: 1, code: "invalid-entry" }]);
assert.deepEqual(cmp.changes.map(c => c.id), ["a"]);
assert.deepEqual(compareRevisionManifests("x", null).issues, [{ side: "before", index: -1, code: "invalid-entry" }, { side: "after", index: -1, code: "invalid-entry" }]);
assert.deepEqual(compareRevisionManifests("x", [e("a", 1, null)]).changes.map(c => c.change), ["added"]);

console.log("revision manifest verified");
