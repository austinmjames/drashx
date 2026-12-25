import assert from "node:assert/strict";
import { sortCitations, validateTanakhNtCitations } from "../lib/tanakh-nt-citations";

const c = (id: string, tanakh: unknown, newTestament: unknown, extra: Record<string, unknown> = {}) => ({ id, tanakh, newTestament, kind: "quotation", attribution: "synthetic fixture note", ...extra });
const codes = (input: unknown) => validateTanakhNtCitations(input).issues.map(i => `${i.index}:${i.code}${i.side ? `:${i.side}` : ""}`);

// Valid link keeps both anchors, kind and trimmed attribution.
let out = validateTanakhNtCitations([c("q1", "Isa 7:14", "Matt 1:23", { attribution: "  fixture A  " })]);
assert.deepEqual(out.issues, []);
assert.deepEqual(out.links, [{ id: "q1", kind: "quotation", attribution: "fixture A",
  tanakh: { osis: "Isa", chapter: 7, verseStart: 14, verseEnd: 14, key: "Isa 7:14-14" },
  newTestament: { osis: "Matt", chapter: 1, verseStart: 23, verseEnd: 23, key: "Matt 1:23-23" } }]);
// Quotation and allusion stay distinct; ranges and alias spellings work.
out = validateTanakhNtCitations([c("a", "Psalms 110:1", "Mark 12:36-37", { kind: "allusion" }), c("b", "Ps 22:1", "Matthew 27:46")]);
assert.deepEqual(out.links.map(l => [l.id, l.kind]).sort(), [["a", "allusion"], ["b", "quotation"]]);
assert.equal(out.links.find(l => l.id === "a")!.newTestament.key, "Mark 12:36-37");
// Hebrew-numeral or Greek references go through the same parser; anything it rejects is invalid.
assert.deepEqual(codes([c("x", "Isa 7:14", "Nowhere 1:1")]), ["0:invalid-anchor:newTestament"]);

for (const id of ["", "  ", 5, undefined, "x".repeat(65)]) assert.deepEqual(codes([c(id as string, "Isa 7:14", "Matt 1:23")]), ["0:invalid-id"], String(id));
assert.deepEqual(codes([c("x".repeat(64), "Isa 7:14", "Matt 1:23")]), []);

// Missing source (Tanakh anchor) and missing attribution.
for (const missing of [undefined, null, "", "   "]) assert.deepEqual(codes([c("m", missing, "Matt 1:23")]), ["0:missing-source:tanakh"], String(missing));
for (const missing of [undefined, null, "", "  ", 5]) assert.deepEqual(codes([c("m", "Isa 7:14", "Matt 1:23", { attribution: missing })]), ["0:missing-attribution"], String(missing));
assert.deepEqual(codes([c("m", "Isa 7:14", "Matt 1:23", { attribution: "x".repeat(301) })]), ["0:missing-attribution"]);
assert.deepEqual(codes([c("m", "Isa 7:14", "Matt 1:23", { attribution: "x".repeat(300) })]), []);
for (const missing of [undefined, null, ""]) assert.deepEqual(codes([c("m", "Isa 7:14", missing)]), ["0:invalid-anchor:newTestament"], String(missing));
assert.deepEqual(codes([c("m", "Isa 7:14", "Matt 1:23", { kind: undefined })]), ["0:invalid-kind"]);
for (const kind of ["quote", "Quotation", "", 1]) assert.deepEqual(codes([c("m", "Isa 7:14", "Matt 1:23", { kind })]), ["0:invalid-kind"], String(kind));
assert.deepEqual(codes([c("", "Isa 7:14", "Matt 1:23", { attribution: "", kind: "x" })]), ["0:invalid-id", "0:invalid-kind", "0:missing-attribution"]);

// Mismatched scope: wrong testament on either side, swapped sides, and non-verse anchors.
assert.deepEqual(codes([c("s", "Matt 1:23", "Mark 1:2")]), ["0:source-not-tanakh:tanakh"]);
assert.deepEqual(codes([c("s", "Isa 7:14", "Gen 1:1")]), ["0:target-not-new-testament:newTestament"]);
assert.deepEqual(codes([c("s", "Matt 1:23", "Isa 7:14")]), ["0:swapped-testaments"]);
assert.deepEqual(codes([c("s", "Gen 1:1", "Exod 3:14")]), ["0:target-not-new-testament:newTestament"]);
assert.deepEqual(codes([c("s", "Matt 1:23", "Mark 1:2")]).length, 1);
assert.deepEqual(codes([c("s", "Isa 7", "Matt 1:23")]), ["0:anchor-not-verse:tanakh"]);
assert.deepEqual(codes([c("s", "Isaiah", "Matthew 1")]), ["0:anchor-not-verse:tanakh", "0:anchor-not-verse:newTestament"]);
assert.deepEqual(codes([c("s", "Isa 7:16-14", "Matt 1:23")]), ["0:reversed-range:tanakh"]);
assert.deepEqual(codes([c("s", "Isa 7:14", "Matt 1:23-23")]), []);
assert.deepEqual(codes([c("s", 5, "Matt 1:23")]), ["0:invalid-anchor:tanakh"]);
assert.deepEqual(codes([c("s", "Isa 7:14-8:1", "Matt 1:23")]), ["0:invalid-anchor:tanakh"]);

// Duplicates: same pair and kind, same pair with a different kind (conflict), same id. First wins.
out = validateTanakhNtCitations([c("a", "Isa 7:14", "Matt 1:23"), c("b", "Isaiah 7:14", "Matthew 1:23"), c("c", "Isa 7:14", "Matt 1:23", { kind: "allusion" }), c("a", "Hos 11:1", "Matt 2:15")]);
assert.deepEqual(out.issues.map(i => `${i.index}:${i.code}`), ["1:duplicate-link", "2:conflicting-kind", "3:duplicate-id"]);
assert.deepEqual(out.links.map(l => l.id), ["a"]);
// Same Tanakh passage cited from two New Testament places, or the reverse, is fine.
assert.equal(validateTanakhNtCitations([c("a", "Isa 7:14", "Matt 1:23"), c("b", "Isa 7:14", "Luke 1:31")]).links.length, 2);
assert.equal(validateTanakhNtCitations([c("a", "Isa 7:14", "Matt 1:23"), c("b", "Isa 7:15", "Matt 1:23")]).links.length, 2);
assert.equal(validateTanakhNtCitations([c("a", "Isa 7:14", "Matt 1:23"), c("b", "Isa 7:14-15", "Matt 1:23")]).links.length, 2);

// Containers; issues never echo input.
assert.deepEqual(validateTanakhNtCitations("x"), { links: [], issues: [{ index: -1, code: "invalid-record" }] });
assert.deepEqual(codes([null, 5, [], "s"]), ["0:invalid-record", "1:invalid-record", "2:invalid-record", "3:invalid-record"]);
assert.deepEqual(validateTanakhNtCitations([]), { links: [], issues: [] });
assert.ok(!JSON.stringify(validateTanakhNtCitations([c("SECRET", "SECRET-REF", "Matt 1:23", { attribution: "" })]).issues).includes("SECRET"));

// Sort: New Testament order of the citing passage, then Tanakh, then quotation before allusion, then id.
const set = [
  c("john", "Isa 53:1", "John 12:38"), c("luke", "Isa 61:1", "Luke 4:18"), c("matt-b", "Hos 11:1", "Matt 2:15"),
  c("matt-a", "Isa 7:14", "Matt 1:23"), c("matt10", "Mic 7:6", "Matt 10:35"), c("matt9", "Hos 6:6", "Matt 9:13"),
  c("allusion", "Gen 12:3", "Matt 1:1", { kind: "allusion" }),
];
const sorted = validateTanakhNtCitations(set).links.map(l => l.id);
assert.deepEqual(sorted, ["allusion", "matt-a", "matt-b", "matt9", "matt10", "luke", "john"]);
assert.deepEqual(validateTanakhNtCitations([...set].reverse()).links.map(l => l.id), sorted);
const link = (id: string, tanakh: string, kind: string) => validateTanakhNtCitations([c(id, tanakh, "Mark 1:2", { kind })]).links[0];
assert.deepEqual(sortCitations([link("z", "Gen 1:1", "quotation"), link("a", "Isa 1:1", "quotation")]).map(l => l.id), ["z", "a"]);
assert.deepEqual(sortCitations([link("a", "Isa 1:1", "allusion"), link("b", "Isa 1:1", "quotation")]).map(l => l.id), ["b", "a"]);
assert.deepEqual(sortCitations([link("b", "Isa 1:1", "quotation"), link("a", "Isa 1:1", "quotation")]).map(l => l.id), ["a", "b"]);
assert.deepEqual(sortCitations([link("b", "Isa 1:2", "quotation"), link("a", "Isa 1:10", "quotation")]).map(l => l.id), ["b", "a"]);
assert.deepEqual(sortCitations([link("b", "Isa 2:1", "quotation"), link("a", "Isa 1:9", "quotation")]).map(l => l.id), ["a", "b"]);
const same = (id: string, end: number) => validateTanakhNtCitations([c(id, `Isa 1:1-${end}`, "Mark 1:2")]).links[0];
assert.deepEqual(sortCitations([same("a", 3), same("b", 2)]).map(l => l.id), ["b", "a"]);
assert.deepEqual(sortCitations([same("a", 9), validateTanakhNtCitations([c("b", "Isa 1:2-3", "Mark 1:2")]).links[0]]).map(l => l.id), ["a", "b"]);
const input = [link("b", "Isa 1:1", "quotation"), link("a", "Isa 1:1", "quotation")]; sortCitations(input); assert.deepEqual(input.map(l => l.id), ["b", "a"]);
const raw = [c("a", "Isa 7:14", "Matt 1:23")]; const snap = JSON.stringify(raw); validateTanakhNtCitations(raw); assert.equal(JSON.stringify(raw), snap);

console.log("tanakh nt citations verified");
