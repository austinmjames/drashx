import assert from "node:assert/strict";
import { alignTranslations, parseVerseKey } from "../lib/parallel-alignment";

const row = (address: string, text: string) => ({ address, text });
const A = { id: "a", label: "Alpha", rows: [row("1:1", "a11"), row("1:2", "a12"), row("1:3", "a13")] };
const B = { id: "b", label: "Beta", rows: [row("1:1", "b11"), row("1:3", "b13")] };

// Keys.
assert.deepEqual(parseVerseKey("3:12"), { chapter: 3, verse: 12, key: "3:12" });
for (const bad of ["0:1", "1:0", "01:2", "1:2:3", "a:b", "", "1:", " 1:1", "10000:1", 5, null]) assert.equal(parseVerseKey(bad), null, String(bad));

// Basic alignment, column order follows input, absent cells are explicit.
let out = alignTranslations([A, B]);
assert.deepEqual(out.issues, []);
assert.deepEqual(out.columns, [{ id: "a", label: "Alpha" }, { id: "b", label: "Beta" }]);
assert.deepEqual(out.rows.map(r => r.key), ["1:1", "1:2", "1:3"]);
assert.deepEqual(out.rows[1].cells.b, { status: "absent" });
assert.deepEqual(out.rows[0].cells.a, { status: "present", segments: [{ address: "1:1", text: "a11" }] });
assert.deepEqual(alignTranslations([B, A]).columns.map(c => c.id), ["b", "a"]);

// Order: numeric, not lexical, and independent of input row order.
const shuffled = alignTranslations([{ id: "a", label: "A", rows: [row("2:1", "x"), row("10:1", "y"), row("1:10", "z"), row("1:2", "w")] }]);
assert.deepEqual(shuffled.rows.map(r => r.key), ["1:2", "1:10", "2:1", "10:1"]);

// Explicit mapping for differing versification: one-to-many, many-to-one, and moved chapter.
const hebrew = { id: "he", label: "Hebrew numbering", rows: [row("3:1", "title"), row("3:2", "first"), row("4:1", "next")], mapping: { "3:1": ["3:1"], "3:2": ["3:1"], "4:1": ["3:2"] } };
const english = { id: "en", label: "English", rows: [row("3:1", "Title and first"), row("3:2", "second")] };
out = alignTranslations([hebrew, english]);
assert.deepEqual(out.issues, []);
assert.deepEqual(out.rows.map(r => r.key), ["3:1", "3:2"]);
assert.deepEqual(out.rows[0].cells.he, { status: "present", segments: [{ address: "3:1", text: "title" }, { address: "3:2", text: "first" }] });
assert.deepEqual(out.rows[1].cells.he, { status: "present", segments: [{ address: "4:1", text: "next" }] });
assert.deepEqual(out.rows[0].cells.en, { status: "present", segments: [{ address: "3:1", text: "Title and first" }] });
// One own verse split across two canonical verses appears in both.
out = alignTranslations([{ id: "s", label: "S", rows: [row("1:1", "joined")], mapping: { "1:1": ["1:1", "1:2", "1:2"] } }]);
assert.deepEqual(out.rows.map(r => [r.key, (r.cells.s as { segments: unknown[] }).segments.length]), [["1:1", 1], ["1:2", 1]]);
// Segment order follows the translation's own order even if rows arrive shuffled.
out = alignTranslations([{ id: "m", label: "M", rows: [row("1:10", "ten"), row("1:2", "two")], mapping: { "1:10": ["1:1"], "1:2": ["1:1"] } }]);
assert.deepEqual((out.rows[0].cells.m as { segments: { text: string }[] }).segments.map(s => s.text), ["two", "ten"]);
out = alignTranslations([{ id: "c", label: "C", rows: [row("2:1", "later"), row("1:30", "earlier")], mapping: { "2:1": ["1:1"], "1:30": ["1:1"] } }]);
assert.deepEqual((out.rows[0].cells.c as { segments: { text: string }[] }).segments.map(s => s.text), ["earlier", "later"]);
// Mapping applies only to its own translation; missing entries are identity.
out = alignTranslations([{ id: "p", label: "P", rows: [row("1:1", "p")], mapping: { "1:1": ["2:1"] } }, { id: "q", label: "Q", rows: [row("1:1", "q")] }]);
assert.deepEqual(out.rows.map(r => r.key), ["1:1", "2:1"]);
assert.equal(out.rows[0].cells.p.status, "absent");
assert.equal(out.rows[1].cells.q.status, "absent");

// Spine adds verses no translation has, and ignores junk.
out = alignTranslations([B], { spine: ["1:2", "1:2", "x", "1:1"] });
assert.deepEqual(out.rows.map(r => r.key), ["1:1", "1:2", "1:3"]);
assert.deepEqual(out.rows[1].cells.b, { status: "absent" });

// Absent translation columns and empty text.
assert.deepEqual(alignTranslations([{ id: "e", label: "E", rows: [] }]), { columns: [{ id: "e", label: "E" }], rows: [], issues: [] });
out = alignTranslations([{ id: "e", label: "E", rows: [row("1:1", "  "), row("1:2", "")] }]);
assert.deepEqual(out.rows.map(r => r.cells.e.status), ["empty", "empty"]);
assert.equal(alignTranslations([]).rows.length, 0);

// Issues: invalid input never throws and never echoes text.
assert.deepEqual(alignTranslations("x").issues, [{ code: "invalid-translation" }]);
out = alignTranslations([A, { ...A, label: "again" }, { id: "", label: "n", rows: [] }, null, { id: "z", label: 1, rows: [] }, { id: "y", label: "Y", rows: "no" }]);
assert.deepEqual(out.issues.map(i => i.code), ["duplicate-translation", "invalid-translation", "invalid-translation", "invalid-translation", "invalid-translation"]);
assert.deepEqual(out.columns.map(c => c.id), ["a"]);
out = alignTranslations([{ id: "i", label: "I", rows: [row("bad", "SECRET"), row("1:1", 5 as never), null as never, row("1:2", "ok"), row("1:2", "dup"), row("1:3", "m"), row("1:4", "n")], mapping: { "1:3": ["x"], "1:4": [] } }]);
assert.deepEqual(out.issues.map(i => i.code), ["invalid-address", "invalid-address", "invalid-address", "duplicate-address", "invalid-mapping", "invalid-mapping"]);
assert.ok(!JSON.stringify(out.issues).includes("SECRET"));
assert.deepEqual(out.rows.map(r => r.key), ["1:2"]);
assert.equal((out.rows[0].cells.i as { segments: { text: string }[] }).segments[0].text, "ok");
// Prototype-ish mapping keys are not inherited.
assert.equal(alignTranslations([{ id: "k", label: "K", rows: [row("1:1", "t")], mapping: Object.create({ "1:1": ["9:9"] }) }]).rows[0].key, "1:1");
assert.doesNotThrow(() => alignTranslations([{ id: "w", label: "W", rows: [row("1:1", "t")], mapping: { "1:1": "1:2" as never } }]));
assert.equal(alignTranslations([{ id: "w", label: "W", rows: [row("1:1", "t")], mapping: { "1:1": "1:2" as never } }]).issues[0].code, "invalid-mapping");

// Text is passed through unchanged (Hebrew points, bidi marks, joiners) and input is not mutated.
const texts = ["בְּרֵאשִׁ֖ית בָּרָ֣א", "\u202Bשלום\u202C\u200D", "ἐν ἀρχῇ", "e\u0301"];
out = alignTranslations([{ id: "h", label: "H", rows: texts.map((t, i) => row(`1:${i + 1}`, t)) }]);
out.rows.forEach((r, i) => assert.ok(Object.is((r.cells.h as { segments: { text: string }[] }).segments[0].text, texts[i])));
const input = [hebrew, english]; const snap = JSON.stringify(input); alignTranslations(input);
assert.equal(JSON.stringify(input), snap);

console.log("parallel alignment verified");

// Prototype-sensitive IDs cannot become cell keys.
for(const id of ["__proto__","constructor","prototype"]){
  const result=alignTranslations([{...A,id}],{spine:["1:1"]});
  assert.equal(result.issues[0]?.code,"invalid-translation");
  assert.equal(result.columns.length,0);
}
