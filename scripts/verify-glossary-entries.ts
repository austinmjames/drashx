import assert from "node:assert/strict";
import { MAX_GLOSSARY_ENTRIES, splitTags, validateGlossaryEntries } from "../lib/glossary-entries";

const g = (id: string, term: unknown, translation: unknown, extra: Record<string, unknown> = {}) => ({ id, term, translation, ...extra });
const codes = (input: unknown) => validateGlossaryEntries(input).issues.map(i => `${i.index}:${i.code}`);

// Valid entry, defaults filled: neutral locale, no context, case-insensitive.
let out = validateGlossaryEntries([g("covenant", "בְּרִית", "covenant")]);
assert.deepEqual(out, { entries: [{ id: "covenant", term: "בְּרִית", translation: "covenant", locale: "und", context: null, caseRule: "ignore" }], issues: [] });
// Everything supplied: locale canonicalized, context kept, text normalized (NFC, spaces collapsed, trimmed).
out = validateGlossaryEntries([g("a1", "  e\u0301  tude ", "  study  ", { locale: "EN-us", context: " Wisdom  literature ", caseRule: "match-source" })]);
assert.deepEqual(out.entries[0], { id: "a1", term: "\u00E9 tude", translation: "study", locale: "en-US", context: "Wisdom literature", caseRule: "match-source" });
assert.equal(validateGlossaryEntries([g("a", "t", "x", { context: null, locale: null })]).entries[0].locale, "und");
assert.equal(validateGlossaryEntries([g("a", "t", "x", { context: null })]).entries[0].context, null);

// Language-neutral: any script goes through untouched, translation may equal the term (names), either side may be RTL.
for (const [term, translation] of [["שלום", "peace"], ["ἀγάπη", "love"], ["سلام", "peace"], ["愛", "love"], ["Moses", "Moses"], ["🕊", "dove"], ["love", "אהבה"]]) {
  const e = validateGlossaryEntries([g("x", term, translation)]);
  assert.deepEqual(e.issues, [], term);
  assert.equal(e.entries[0].term, term.normalize("NFC"));
  assert.equal(e.entries[0].translation, translation);
}
assert.equal(validateGlossaryEntries([g("x", "\u200Fשלום\u200E", "peace")]).entries[0].term, "\u200Fשלום\u200E");
assert.deepEqual(codes([g("x", "a\u202Eb", "t")]), ["0:invalid-term"]);
assert.deepEqual(codes([g("x", "a\u2066b", "t")]), ["0:invalid-term"]);
for (const bad of ["a\u000Bb", "a\u000cb", "a\u000fb", "a\u001fb", "a\u009fb", "a\u0000b", "a\nb\u2028", "a\u0085b", "\uFEFFa", "a\u007Fb"]) assert.deepEqual(codes([g("x", bad, "t")]), ["0:invalid-term"], JSON.stringify(bad));
// Plain newlines and tabs are whitespace, not control rejects.
assert.equal(validateGlossaryEntries([g("x", "a\n\tb", "t")]).entries[0].term, "a b");
assert.deepEqual(codes([g("x", "a\u0007b", "t")]), ["0:invalid-term"]);

// Term, translation, context length and content rules (counted in characters, not code units).
for (const v of ["", "   ", "\u200B".repeat(0), 5, null, undefined]) { assert.deepEqual(codes([g("x", v, "t")]), ["0:invalid-term"], String(v)); assert.deepEqual(codes([g("x", "t", v)]), ["0:invalid-translation"], String(v)); }
assert.deepEqual(codes([g("x", "a".repeat(200), "t")]), []);
assert.deepEqual(codes([g("x", "a".repeat(201), "t")]), ["0:invalid-term"]);
assert.deepEqual(codes([g("x", "\u{1F54A}".repeat(200), "t")]), []);
assert.deepEqual(codes([g("x", "\u{1F54A}".repeat(201), "t")]), ["0:invalid-term"]);
assert.deepEqual(codes([g("x", "t", "a".repeat(500))]), []);
assert.deepEqual(codes([g("x", "t", "a".repeat(501))]), ["0:invalid-translation"]);
assert.deepEqual(codes([g("x", "t", "x", { context: "a".repeat(200) })]), []);
for (const context of ["", "  ", 5, "a".repeat(201), "a\u0000"]) assert.deepEqual(codes([g("x", "t", "x", { context })]), ["0:invalid-context"], String(context));

// Locale: valid BCP 47 canonicalized; invalid, multiple, padded or private-use rejected.
for (const [given, want] of [["he", "he"], ["he-IL", "he-IL"], ["zh-hant-tw", "zh-Hant-TW"], ["EL", "el"], ["und", "und"], ["sr-Latn-RS", "sr-Latn-RS"]]) assert.equal(validateGlossaryEntries([g("x", "t", "x", { locale: given })]).entries[0]?.locale, want, given);
for (const bad of ["e", "en_US", "en, fr", " en", "en ", "", "x-private", "not a locale", 5, "a".repeat(36), "en-"]) assert.deepEqual(codes([g("x", "t", "x", { locale: bad })]), ["0:invalid-locale"], JSON.stringify(bad));

assert.deepEqual(codes([g("x", "t", "x", { locale: "en-Latn-US-u-ca-gregory-nu-latn" })]), []);
assert.equal(validateGlossaryEntries([g("x", "t", "x", { locale: "de-DE-u-co-phonebk-ca-gregory-kf-up" })]).entries[0]?.locale, "de-DE-u-ca-gregory-co-phonebk-kf-up");
assert.deepEqual(codes([g("x", "t", "x", { locale: "sl-rozaj-biske-1994-u-ca-buddhist-nu-latn" })]), ["0:invalid-locale"]);

// Case rule.
for (const caseRule of ["exact", "ignore", "match-source"]) assert.equal(validateGlossaryEntries([g("x", "t", "x", { caseRule })]).entries[0].caseRule, caseRule);
for (const caseRule of ["upper", "Exact", "", 1, null]) assert.deepEqual(codes([g("x", "t", "x", { caseRule })]), ["0:invalid-case-rule"], String(caseRule));

// Ids.
for (const id of ["", "A", "a b", "-a", "a_b", "é", "x".repeat(65), 5, null]) assert.deepEqual(codes([g(id as string, "t", "x")]), ["0:invalid-id"], String(id));
assert.deepEqual(codes([g("x".repeat(64), "t", "x")]), []);
out = validateGlossaryEntries([g("a", "one", "1"), g("a", "two", "2")]);
assert.deepEqual(out.issues, [{ index: 1, code: "duplicate-id" }]);
assert.equal(out.entries.length, 1);

// Exact duplicates and conflicts: same term, locale and context. Different locale, context or case rule is a different entry.
assert.deepEqual(codes([g("a", "grace", "chesed"), g("b", "grace", "chesed")]), ["1:duplicate-entry"]);
assert.deepEqual(codes([g("a", "grace", "chesed"), g("b", "grace", "favor")]), ["1:conflicting-entry"]);
assert.deepEqual(codes([g("a", "grace", "chesed"), g("b", "  Grace ", "chesed")]), ["1:duplicate-entry"]);
assert.deepEqual(codes([g("a", "grace", "chesed", { caseRule: "match-source" }), g("b", "GRACE", "chesed", { caseRule: "match-source" })]), ["1:duplicate-entry"]);
assert.deepEqual(codes([g("a", "grace", "x", { caseRule: "exact" }), g("b", "Grace", "y", { caseRule: "exact" })]), []);
assert.deepEqual(codes([g("a", "grace", "x", { caseRule: "exact" }), g("b", "grace", "y", { caseRule: "exact" })]), ["1:conflicting-entry"]);
assert.deepEqual(codes([g("a", "grace", "x", { caseRule: "exact" }), g("b", "grace", "y", { caseRule: "ignore" })]), []);
assert.deepEqual(codes([g("a", "grace", "x", { locale: "he" }), g("b", "grace", "y", { locale: "el" })]), []);
assert.deepEqual(codes([g("a", "grace", "x", { locale: "en-us" }), g("b", "grace", "y", { locale: "en-US" })]), ["1:conflicting-entry"]);
assert.deepEqual(codes([g("a", "grace", "x"), g("b", "grace", "y", { locale: "he" })]), []);
assert.deepEqual(codes([g("a", "grace", "x", { context: "Law" }), g("b", "grace", "y", { context: "law" })]), ["1:conflicting-entry"]);
assert.deepEqual(codes([g("a", "grace", "x", { context: "Law" }), g("b", "grace", "y", { context: "Prophets" })]), []);
assert.deepEqual(codes([g("a", "grace", "x"), g("b", "grace", "y", { context: "Law" })]), []);
// Identity is not a naive join: tricky strings cannot collide.
assert.deepEqual(codes([g("a", "a", "x", { context: "b" }), g("b", "a b", "y")]), []);
// Hebrew with different points is a different term; NFC-equivalent spellings are the same.
assert.deepEqual(codes([g("a", "בְּרִית", "covenant"), g("b", "ברית", "pact")]), []);
assert.deepEqual(codes([g("a", "e\u0301", "x"), g("b", "\u00E9", "y")]), ["1:conflicting-entry"]);
// The first entry wins; rejected entries add nothing.
out = validateGlossaryEntries([g("a", "grace", "x"), g("b", "grace", "y"), g("c", "mercy", "z")]);
assert.deepEqual(out.entries.map(e => e.id), ["a", "c"]);

// Several problems in one entry are all reported; later entries are unaffected.
out = validateGlossaryEntries([g("", "", "", { locale: "x_", caseRule: "no", context: "" }), g("ok", "t", "x")]);
assert.deepEqual(out.issues.map(i => i.code), ["invalid-id", "invalid-term", "invalid-translation", "invalid-locale", "invalid-context", "invalid-case-rule"]);
assert.deepEqual(out.entries.map(e => e.id), ["ok"]);

// Containers, limits, no echo, no mutation.
assert.deepEqual(validateGlossaryEntries("x"), { entries: [], issues: [{ index: -1, code: "invalid-entry" }] });
assert.deepEqual(codes([null, 5, [], "s"]), ["0:invalid-entry", "1:invalid-entry", "2:invalid-entry", "3:invalid-entry"]);
assert.deepEqual(validateGlossaryEntries([]), { entries: [], issues: [] });
const many = validateGlossaryEntries(Array.from({ length: MAX_GLOSSARY_ENTRIES + 3 }, (_, i) => g(`e${i}`, `term ${i}`, "x")));
assert.equal(MAX_GLOSSARY_ENTRIES, 5000);
assert.equal(many.entries.length, 5000);
assert.equal(many.issues.filter(i => i.code === "too-many-entries").length, 1);
assert.ok(!JSON.stringify(validateGlossaryEntries([g("SECRET", "SECRET\u0000", "SECRET", { locale: "SECRET" })]).issues).includes("SECRET"));
const raw = [g("a", " t ", " x ", { locale: "HE" })]; const snap = JSON.stringify(raw); validateGlossaryEntries(raw); assert.equal(JSON.stringify(raw), snap);

// Notes keep their lines, tags are short, trimmed and one per spelling. Entries without them are unchanged.
out = validateGlossaryEntries([g("n", "חֶסֶד", "kindness", { note: "  First.\r\nשורה שנייה.  ", tags: [" Psalms ", "psalms", "ספר  תהילים", ""] })]);
assert.deepEqual([out.entries[0].note, out.entries[0].tags, out.issues], ["First.\nשורה שנייה.", ["Psalms", "ספר תהילים"], []]);
assert.deepEqual(validateGlossaryEntries(out.entries).entries, out.entries, "stable when saved again");
assert.deepEqual(Object.keys(validateGlossaryEntries([g("n", "a", "b", { note: " ", tags: [] })]).entries[0]), Object.keys(validateGlossaryEntries([g("n", "a", "b")]).entries[0]));
for (const note of [5, "a\u202Eb", "x".repeat(2001)]) assert.deepEqual(codes([g("n", "a", "b", { note })]), ["0:invalid-note"]);
for (const tags of ["Psalms", [5], ["x".repeat(41)], ["a\u202Eb"], Array.from({ length: 11 }, (_, i) => `t${i}`)]) assert.deepEqual(codes([g("n", "a", "b", { tags })]), ["0:invalid-tags"]);
assert.deepEqual(codes([g("a", "a", "b", { tags: ["x"] }), g("b", "a", "b", { tags: ["y"] })]), ["1:duplicate-entry"], "a tag does not make a second entry");
assert.deepEqual(splitTags("Psalms, ספר،شعر、詩\n , Law"), ["Psalms", "ספר", "شعر", "詩", "Law"]);
console.log("glossary entries verified");
