// Claude (#199): synthetic boundary tests for the layout preset validator.
import { MIN_TEXT_HEIGHT_IN, MIN_TEXT_WIDTH_IN, validateLayoutPreset, type LayoutPresetProposal } from "../lib/layout-preset-validation";
import { KDP_HARDCOVER_OUTSIDE_IN, KDP_HARDCOVER_TRIMS, hardcoverPreset, kdpHardcoverGutterIn, type HardcoverMarginPreset } from "../lib/print";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const codes = (p: unknown, pages = 0) => validateLayoutPreset(p, pages).issues.map(i => i.code + (i.field ? `:${i.field}` : "")).join();
const good = (over: Partial<LayoutPresetProposal> = {}): LayoutPresetProposal => ({
  id: "synthetic-7x10", trimIndex: 3, marginPreset: "standard", widthIn: 7, heightIn: 10, bleedIn: 0,
  topIn: 0.75, bottomIn: 0.85, outsideIn: 0.75, gutterIn: 0.85, ...over,
});

// Every preset the composer already ships (all trims, both families, every page band) validates.
for (const [trimIndex, trim] of KDP_HARDCOVER_TRIMS.entries()) {
  for (const marginPreset of ["standard", "minimal"] as HardcoverMarginPreset[]) {
    for (const pages of [75, 150, 151, 300, 301, 500, 501, 550]) {
      const preset = hardcoverPreset(trimIndex, marginPreset, pages);
      const result = validateLayoutPreset({ id: `${marginPreset}-${trimIndex}`, trimIndex, marginPreset, ...preset }, pages);
      assert(result.ok && preset.widthIn === trim.widthIn, `shipped preset rejected: trim ${trimIndex} ${marginPreset} ${pages}p ${codes({ id: "x", trimIndex, marginPreset, ...preset }, pages)}`);
    }
  }
}
assert(validateLayoutPreset(good()).ok && validateLayoutPreset(good()).issues.length === 0, "baseline passes");
assert(JSON.stringify(validateLayoutPreset(good())) === JSON.stringify(validateLayoutPreset(good())), "deterministic");

// Not an object.
for (const bad of [null, undefined, 5, "x", [], true]) assert(codes(bad) === "invalid-preset", "non-object rejected");

// Finite numbers: NaN, Infinity, strings, null, missing.
for (const field of ["widthIn", "heightIn", "bleedIn", "topIn", "bottomIn", "outsideIn", "gutterIn"] as const) {
  for (const value of [NaN, Infinity, -Infinity, "7", null, undefined]) {
    assert(codes({ ...good(), [field]: value }).includes(`not-finite:${field}`), `${field}=${String(value)} should be not-finite`);
  }
}

// Names and named settings.
assert(codes(good({ id: "a".repeat(48) })) === "" && codes(good({ id: "a".repeat(49) })) === "invalid-id:id", "id length boundary 48");
for (const id of ["", "Upper", "has space", "-lead", "tiny_under", "ב", "a/b", "../x", 7 as unknown as string]) assert(codes(good({ id })) === "invalid-id:id", `bad id accepted: ${String(id)}`);
assert(codes(good({ marginPreset: "wide" as HardcoverMarginPreset })) === "unknown-margin-preset:marginPreset", "unknown margin family");
for (const trimIndex of [-1, 5, 1.5, NaN, "3" as unknown as number]) assert(codes(good({ trimIndex })).includes("unknown-trim:trimIndex"), `trimIndex ${String(trimIndex)} rejected`);
assert(codes(good({ widthIn: 6 })) === "trim-mismatch:widthIn", "dimensions must match the named trim");
assert(codes(good({ heightIn: 9 })) === "trim-mismatch:widthIn", "a wrong height is a trim mismatch too");
assert(codes(good({ trimIndex: 4, widthIn: 8.25, heightIn: 11 })) === "", "other fixed trim validates with its own size");

// Bleed.
assert(codes(good({ bleedIn: 0.125 })) === "bleed-unsupported:bleedIn", "hardcover has no bleed");

// Margin floor boundary (the app's 0.5 in outside floor).
assert(KDP_HARDCOVER_OUTSIDE_IN === 0.5, "floor constant is reused, not restated");
for (const field of ["topIn", "bottomIn", "outsideIn"] as const) {
  assert(codes(good({ [field]: 0.5 })) === "", `${field} at floor passes`);
  assert(codes(good({ [field]: 0.4999 })) === `margin-too-small:${field}`, `${field} just under floor fails`);
  assert(codes(good({ [field]: -1 })) === `margin-too-small:${field}`, `${field} negative fails`);
}

// Gutter boundaries follow the KDP page bands.
for (const [pages, min] of [[100, 0.375], [150, 0.375], [151, 0.5], [300, 0.5], [301, 0.625], [500, 0.625], [501, 0.75], [900, 0.75]] as const) {
  assert(kdpHardcoverGutterIn(pages) === min, "band table sanity");
  assert(codes(good({ gutterIn: min }), pages) === "", `${pages} pages: gutter ${min} passes`);
  assert(codes(good({ gutterIn: min - 0.001 }), pages) === "gutter-too-small:gutterIn", `${pages} pages: gutter under ${min} fails`);
}
assert(codes(good({ gutterIn: 0.375 })) === "" && codes(good({ gutterIn: 0.374 })) === "gutter-too-small:gutterIn", "unknown page count uses the lowest band");
assert(codes(good({ gutterIn: 0.4 }), NaN) === "" && codes(good({ gutterIn: 0.4 }), -5) === "", "nonsense page count treated as unknown");

// Minimum text area boundaries on the smallest trim (5.5 x 8.5).
const small = { trimIndex: 0, widthIn: 5.5, heightIn: 8.5 };
assert(validateLayoutPreset(good({ ...small, outsideIn: 1, gutterIn: 1.5 })).ok, "text width exactly the minimum passes");
assert(codes(good({ ...small, outsideIn: 1, gutterIn: 1.51 })) === "text-area-too-small", "just under minimum width fails");
assert(validateLayoutPreset(good({ ...small, topIn: 1.75, bottomIn: 1.75, outsideIn: 0.75, gutterIn: 0.85 })).ok, "text height exactly the minimum passes");
assert(codes(good({ ...small, topIn: 1.75, bottomIn: 1.76 })) === "text-area-too-small", "just under minimum height fails");
const area = validateLayoutPreset(good({ ...small, outsideIn: 1, gutterIn: 1.5 })).textAreaIn;
assert(area?.width === MIN_TEXT_WIDTH_IN && area.height === 8.5 - 0.75 - 0.85, "text area reported in inches");
assert(codes(good({ topIn: 6, bottomIn: 6 })) === "text-area-too-small", "margins larger than the page fail instead of going negative silently");
assert(validateLayoutPreset({ ...good(), widthIn: NaN }).textAreaIn === null, "no text area when a dimension is unusable");
assert(MIN_TEXT_HEIGHT_IN === 5, "height minimum documented");

// Multiple problems come back together, in a fixed order, with no submitted values echoed.
const many = validateLayoutPreset({ id: "BAD ID with secret-שלום", trimIndex: 9, marginPreset: "Q", widthIn: NaN, heightIn: 10, bleedIn: 1, topIn: 0, bottomIn: 0, outsideIn: 0, gutterIn: 0 });
assert(!many.ok && many.issues.length >= 6, "all issues reported");
assert(!/secret|שלום|BAD/.test(JSON.stringify(many)), "submitted text never echoed");
assert(JSON.stringify(many) === JSON.stringify(validateLayoutPreset({ id: "BAD ID with secret-שלום", trimIndex: 9, marginPreset: "Q", widthIn: NaN, heightIn: 10, bleedIn: 1, topIn: 0, bottomIn: 0, outsideIn: 0, gutterIn: 0 })), "stable issue order");

// Inputs are not mutated and extra or prototype fields are ignored.
const frozen = Object.freeze(good());
validateLayoutPreset(frozen);
assert(validateLayoutPreset({ ...good(), extra: "<script>", __proto__: { widthIn: 1 } }).ok, "unknown fields are ignored");

console.log("layout preset validation checks passed");
