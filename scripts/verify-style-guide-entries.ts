// Claude (#188): synthetic tests for the style-guide entry validator and normalizer.
import { STYLE_GUIDE_LIMITS, normalizeStyleGuide } from "../lib/style-guide-entries";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const j = (value: unknown) => JSON.stringify(value);
const issues = (input: unknown) => normalizeStyleGuide(input).issues.map(i => `${i.index}:${i.code}${i.field ? `:${i.field}` : ""}`).join();
const e = (over: Record<string, unknown> = {}) => ({ language: "en", term: "covenant", rendering: "covenant", ...over });

// Clean entries pass through, trimmed and with whitespace collapsed.
const ok = normalizeStyleGuide([e({ term: "  steadfast \n  love ", rendering: " chesed  (loyal love) ", language: " EN " })]);
assert(!ok.issues.length && j(ok.entries) === j([{ language: "en", term: "steadfast love", rendering: "chesed (loyal love)" }]), "trim, collapse and lowercase language");
assert(j(normalizeStyleGuide([]).entries) === "[]" && issues([]) === "", "empty guide is fine");

// Blank fields.
assert(issues([e({ term: "" })]) === "0:blank-term:term" && issues([e({ term: "  \n\t " })]) === "0:blank-term:term", "blank term");
assert(issues([e({ rendering: "   " })]) === "0:blank-rendering:rendering" && issues([e({ rendering: undefined })]) === "0:blank-rendering:rendering", "blank or missing rendering");
assert(issues([e({ term: 5 })]) === "0:blank-term:term", "non-string term");
const blanks = normalizeStyleGuide([e({ example: "   ", note: "\n\n" })]);
assert(!blanks.issues.length && !("example" in blanks.entries[0]) && !("note" in blanks.entries[0]), "blank optional fields are dropped, not errors");
assert(issues([e({ example: 5 })]) === "0:invalid-entry:example" && issues([e({ note: {} })]) === "0:invalid-entry:note", "non-string optional fields rejected");

// Language tags are checked for shape only, never against a list.
for (const language of ["he", "grc", "en", "tlh", "he-Latn", "zh-Hant-TW"]) assert(issues([e({ language })]) === "", `tag ${language}`);
for (const language of ["", "e", "english", "en_US", "en us", "1e", "../x", 5, undefined]) assert(issues([e({ language })]) === "0:invalid-language:language", `bad tag ${String(language)}`);

// Duplicates in the same language: case, spacing, Unicode form and direction marks do not make a new term.
const dupes = normalizeStyleGuide([
  e({ term: "Covenant" }), e({ term: "covenant" }), e({ term: "  COVENANT  " }), e({ term: "cov\u00a0enant" }),
  e({ term: "covenant", rendering: "pact" }),
  e({ term: "covenant", language: "he" }),
]);
assert(dupes.entries.length === 3, "kept: first covenant, the nbsp-split term (a different word), and the Hebrew-tagged one");
assert(j(dupes.issues.map(i => [i.index, i.code])) === j([[1, "duplicate-term"], [2, "duplicate-term"], [4, "conflicting-term"]]), "duplicates and a conflict by position");
assert(dupes.entries.map(x => x.term).join("|") === "Covenant|cov enant|covenant", "kept terms in order");
assert(dupes.entries[0].term === "Covenant", "first spelling wins");
assert(dupes.entries.some(x => x.language === "he"), "same term in another language is a different entry");
const mixed = normalizeStyleGuide([e({ term: "בְּרִית", language: "he" }), e({ term: "\u200fבְּרִית\u200f", language: "he" }), e({ term: "é" }), e({ term: "e\u0301" })]);
assert(j(mixed.issues.map(i => i.index)) === "[1,3]", "bidi marks and canonical equivalents are duplicates");
assert(mixed.entries[0].term === "בְּרִית", "Hebrew term kept as written");

// Original-language examples and notes are preserved exactly.
const hebrew = "בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים";           // points and cantillation
const reordered = "\u05d1\u05bc\u05b0\u05e8"; // dagesh then sheva (not canonical order)
const greek = "Ἐν ἀρχῇ ἦν ὁ λόγος";
const note = "Line one\n\tindented  with   spaces \u200fרטל\u200f and a joiner\u200d.\n";
const kept = normalizeStyleGuide([e({ language: "he", term: "ברית", rendering: "covenant", example: hebrew, note })]);
assert(kept.entries[0].example === hebrew && kept.entries[0].note === note, "example and note unchanged, including whitespace and marks");
assert(normalizeStyleGuide([e({ example: reordered })]).entries[0].example === reordered, "combining marks are not reordered");
assert(normalizeStyleGuide([e({ language: "grc", term: "λόγος", rendering: "word", example: greek })]).entries[0].example === greek, "Greek example unchanged");
assert(normalizeStyleGuide([e({ example: "  padded  " })]).entries[0].example === "  padded  ", "free text is not even trimmed");

// Control characters and length limits at the boundary.
assert(issues([e({ term: "a\u0000b" })]) === "0:control-characters:term" && issues([e({ rendering: "a\u007fb" })]) === "0:control-characters:rendering", "controls in term and rendering");
assert(issues([e({ note: "a\u0007b" })]) === "0:control-characters:note" && issues([e({ example: "a\u0085b" })]) === "0:control-characters:example", "controls in free text");
assert(issues([e({ note: "a\u0008b" })]) === "0:control-characters:note" && issues([e({ note: "a\u000bb" })]) === "0:control-characters:note", "backspace and vertical tab are controls");
assert(issues([e({ note: "tabs\tand\nnewlines\r\nok" })]) === "", "tab and newlines allowed in free text");
for (const [field, max] of [["term", 200], ["rendering", 500], ["example", 2000], ["note", 2000]] as const) {
  assert(issues([e({ [field]: "x".repeat(max) })]) === "", `${field} at limit passes`);
  assert(issues([e({ [field]: "x".repeat(max + 1) })]) === `0:too-long:${field}`, `${field} over limit fails`);
}
assert(STYLE_GUIDE_LIMITS.entries === 5000, "entry cap documented");
const many = normalizeStyleGuide(Array.from({ length: 5002 }, (_, i) => e({ term: `t${i}` })));
assert(many.entries.length === 5000 && j(many.issues) === j([{ index: 5000, code: "too-many-entries" }]), "entry cap reported once");

// Bad shapes, several issues at once, and the output never echoes submitted text.
assert(issues("nope") === "-1:invalid-entry" && issues(null) === "-1:invalid-entry", "non-array input");
assert(issues([null, 5, [], "x"]) === "0:invalid-entry,1:invalid-entry,2:invalid-entry,3:invalid-entry", "non-object entries");
const multi = normalizeStyleGuide([e({ language: "??", term: "", rendering: "" }), e(), e({ term: "SECRET-שלום", rendering: "x".repeat(501) })]);
assert(multi.issues.length === 4 && multi.entries.length === 1, "every problem reported; valid entries kept");
assert(!/SECRET|שלום/.test(j(multi.issues)), "issues carry positions and codes only");

// Deterministic, input unchanged, unknown fields dropped.
const frozen = Object.freeze([Object.freeze(e({ extra: "<script>", __proto__: { evil: true } }))]);
const a = normalizeStyleGuide(frozen);
assert(j(a) === j(normalizeStyleGuide(frozen)) && j(Object.keys(a.entries[0]).sort()) === j(["language", "rendering", "term"]), "deterministic, unknown fields dropped");

console.log("style guide entry checks passed");
