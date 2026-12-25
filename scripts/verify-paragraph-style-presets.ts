import assert from "node:assert/strict";
import { describeParagraphStyle, MAX_STYLE_PRESETS, validateParagraphStyleSet, type ParagraphStylePreset } from "../lib/paragraph-style-presets";

const good = (kind: string, id: string, extra: Record<string, unknown> = {}) => ({ id, kind, isDefault: true, fontSizeRem: 1, lineHeight: 1.5, fontWeight: 400, ...extra });
const base = () => [good("heading", "h", { fontWeight: 700 }), good("body", "b"), good("quote", "q", { italic: true })];
const codes = (input: unknown, opts?: Parameters<typeof validateParagraphStyleSet>[1]) => validateParagraphStyleSet(input, opts).issues.map(i => `${i.index}:${i.code}${i.field ? `:${i.field}` : ""}`);

// Valid set: optional fields are filled, nothing else changes.
const ok = validateParagraphStyleSet(base());
assert.deepEqual(ok.issues, []);
assert.equal(ok.presets.length, 3);
assert.deepEqual(ok.presets[1], { id: "b", kind: "body", isDefault: true, fontSizeRem: 1, lineHeight: 1.5, fontWeight: 400, letterSpacingEm: 0, indentEm: 0, spaceBeforeRem: 0, spaceAfterRem: 0, align: "start", italic: false });

// Unknown fields are dropped (no raw CSS smuggled through).
const extra = validateParagraphStyleSet([good("heading", "h", { css: "x:y", direction: "rtl" }), good("body", "b"), good("quote", "q")]);
assert.deepEqual(Object.keys(extra.presets[0]).sort(), Object.keys(ok.presets[0]).sort());

// Not an array / bad entries.
assert.deepEqual(codes("x"), ["-1:invalid-preset:set"]);
assert.ok(codes([null, 3, [], ...base()]).slice(0, 3).every(c => c.endsWith("invalid-preset")));

// Numeric boundaries: both edges pass, just outside fails, junk fails.
const edges: [string, number, number][] = [["fontSizeRem", 0.75, 3], ["lineHeight", 1, 2.5], ["letterSpacingEm", -0.05, 0.2], ["indentEm", 0, 4], ["spaceBeforeRem", 0, 4], ["spaceAfterRem", 0, 4]];
for (const [field, min, max] of edges) {
  for (const value of [min, max]) assert.deepEqual(codes([good("heading", "h", { [field]: value }), good("body", "b"), good("quote", "q")]), [], `${field}=${value}`);
  for (const value of [min - 0.001, max + 0.001]) assert.deepEqual(codes([good("heading", "h", { [field]: value }), good("body", "b"), good("quote", "q")]).filter(c => !c.startsWith("-1")), [`0:out-of-range:${field}`], `${field}=${value}`);
  for (const value of [Number.NaN, Infinity, -Infinity, "1", {}, true]) assert.deepEqual(codes([good("heading", "h", { [field]: value }), good("body", "b"), good("quote", "q")]).filter(c => !c.startsWith("-1")), [`0:invalid-number:${field}`], `${field}=${String(value)}`);
}
// Required numerics cannot be omitted; optional ones can.
assert.ok(codes([{ id: "h", kind: "heading", isDefault: true, lineHeight: 1.5, fontWeight: 400 }]).includes("0:invalid-number:fontSizeRem"));
assert.ok(codes([{ id: "h", kind: "heading", isDefault: true, fontSizeRem: 1, fontWeight: 400 }]).includes("0:invalid-number:lineHeight"));

// Weight: integer multiples of 100 from 100 to 900.
for (const w of [100, 400, 900]) assert.deepEqual(codes([good("heading", "h", { fontWeight: w }), good("body", "b"), good("quote", "q")]), []);
for (const w of [0, 50, 450, 1000, 400.5, "400", undefined, Number.NaN]) assert.ok(codes([good("heading", "h", { fontWeight: w }), good("body", "b"), good("quote", "q")]).includes("0:invalid-weight:fontWeight"), String(w));

// Ids and kinds.
for (const id of ["", "H", "a b", "-a", "a_b", "é", "x".repeat(49), 5, null]) assert.ok(codes([good("heading", id as string), good("body", "b"), good("quote", "q")]).includes("0:invalid-id:id"), String(id));
assert.deepEqual(codes([good("heading", "x".repeat(48)), good("body", "b"), good("quote", "q")]), []);
for (const kind of ["title", "Heading", "", 1]) assert.ok(codes([good(kind as string, "h"), good("body", "b"), good("quote", "q")]).includes("0:invalid-kind:kind"));
assert.ok(codes([{ ...good("heading", "h"), isDefault: "yes" }]).includes("0:invalid-boolean:isDefault"));

// Alignment is logical only, so right-to-left text is never forced.
for (const align of ["start", "center", "end", "justify"]) assert.deepEqual(codes([good("heading", "h", { align }), good("body", "b"), good("quote", "q")]), []);
for (const align of ["left", "right", "Start", "", 3]) assert.ok(codes([good("heading", "h", { align }), good("body", "b"), good("quote", "q")]).includes("0:invalid-align:align"), String(align));
assert.ok(codes([good("heading", "h", { italic: "true" }), good("body", "b"), good("quote", "q")]).includes("0:invalid-boolean:italic"));

// Color tokens: custom-property names only; never raw colors, urls or expressions.
for (const t of ["--color-fg", "--a", "--md-sys-color-on-surface-variant"]) assert.deepEqual(codes([good("heading", "h", { colorToken: t }), good("body", "b"), good("quote", "q")]), [], t);
for (const t of ["red", "#fff", "--", "--A", "--1a", "--a--b", "--a-", "var(--a)", "--a;color:red", "--a)", "url(x)", "--a b", "--" + "a".repeat(63), 7]) assert.ok(codes([good("heading", "h", { colorToken: t }), good("body", "b"), good("quote", "q")]).includes("0:invalid-token:colorToken"), String(t));
assert.deepEqual(codes([good("heading", "h", { colorToken: "--" + "a".repeat(62) }), good("body", "b"), good("quote", "q")]), []);
const known = new Set(["--color-fg"]);
assert.deepEqual(codes([good("heading", "h", { colorToken: "--color-fg" }), good("body", "b"), good("quote", "q")], { knownTokens: known }), []);
assert.ok(codes([good("heading", "h", { colorToken: "--color-bg" }), good("body", "b"), good("quote", "q")], { knownTokens: known }).includes("0:unknown-token:colorToken"));

// Set rules: duplicate ids, exactly one default per kind.
assert.ok(codes([...base(), good("body", "b", { isDefault: false })]).includes("3:duplicate-id:id"));
assert.deepEqual(validateParagraphStyleSet([good("heading", "h"), good("body", "b")]).issues, [{ index: -1, code: "missing-default", field: "isDefault", kind: "quote" }]);
assert.deepEqual(validateParagraphStyleSet([...base(), good("body", "b2")]).issues, [{ index: -1, code: "multiple-defaults", field: "isDefault", kind: "body" }]);
assert.deepEqual(codes([...base(), good("body", "b2", { isDefault: false })]), []);
assert.equal(validateParagraphStyleSet([]).issues.length, 3);
// An invalid default does not count as a default.
assert.ok(codes([good("heading", "h", { fontSizeRem: 99 }), good("body", "b"), good("quote", "q")]).includes("-1:missing-default:isDefault"));
// Size cap.
const many = Array.from({ length: MAX_STYLE_PRESETS + 5 }, (_, i) => good("body", `p${i}`, { isDefault: i === 0 }));
const capped = validateParagraphStyleSet(many);
assert.equal(capped.presets.length, MAX_STYLE_PRESETS);
assert.equal(capped.issues.filter(i => i.code === "too-many-presets").length, 1);

// Issues never echo input values.
const hostile = "--a;color:red<script>";
assert.ok(!JSON.stringify(validateParagraphStyleSet([good("heading", hostile, { colorToken: hostile })]).issues).includes("script"));

// Input is not mutated; output is a copy.
const input = base(); const snapshot = JSON.stringify(input);
validateParagraphStyleSet(input);
assert.equal(JSON.stringify(input), snapshot);

// Presentation only: text comes back as the identical string, RTL and Hebrew points intact.
const preset = validateParagraphStyleSet([good("heading", "h", { align: "end", colorToken: "--color-fg", italic: true, indentEm: 1.25, letterSpacingEm: -0.025 }), good("body", "b"), good("quote", "q")]).presets[0] as ParagraphStylePreset;
for (const text of ["בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים", "\u202Bשלום\u202C \u200Dx\u200F", "", "  spaces  \n", "ἐν ἀρχῇ", "e\u0301 \u212B"]) {
  const out = describeParagraphStyle(preset, text);
  assert.equal(out.text, text);
  assert.ok(Object.is(out.text, text));
}
const d = describeParagraphStyle(preset, "x").declarations;
assert.deepEqual(d, { "font-size": "1rem", "line-height": "1.5", "font-weight": "400", "font-style": "italic", "letter-spacing": "-0.025em", "text-indent": "1.25em", "margin-block-start": "0rem", "margin-block-end": "0rem", "text-align": "end", color: "var(--color-fg)" });
assert.ok(!("direction" in d) && !("unicode-bidi" in d));
assert.ok(!("color" in describeParagraphStyle(ok.presets[1], "x").declarations));
assert.equal(describeParagraphStyle({ ...ok.presets[1], letterSpacingEm: -0 }, "x").declarations["letter-spacing"], "0em");

console.log("paragraph style presets verified");
