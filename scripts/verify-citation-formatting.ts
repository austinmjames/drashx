import assert from "node:assert/strict";
import { formatCitation, type CitationEntry } from "../lib/citation-formatting";

const F = "\u2068", P = "\u2069";
const book: CitationEntry = { authors: [{ family: "Smith", given: "Jane Anne" }], year: 2020, title: "On Things", pages: { start: 12, end: 15 } };

// Author-date.
let r = formatCitation(book, "author-date");
assert.deepEqual(r, { inText: "(Smith 2020, pp. 12\u201315)", reference: "Smith, J. A. (2020). On Things. pp. 12\u201315.", issues: [] });
r = formatCitation({ ...book, authors: [{ family: "Smith", given: "Jane" }, { family: "Jones", given: "K" }] }, "author-date");
assert.equal(r.inText, "(Smith & Jones 2020, pp. 12\u201315)");
assert.equal(r.reference, "Smith, J., & Jones, K. (2020). On Things. pp. 12\u201315.");
r = formatCitation({ ...book, authors: [{ family: "A", given: "x" }, { family: "B", given: "y" }, { family: "C", given: "z" }] }, "author-date");
assert.equal(r.inText, "(A et al. 2020, pp. 12\u201315)");
assert.equal(r.reference, "A, x., B, y., & C, z. (2020). On Things. pp. 12\u201315.");

// Numeric.
r = formatCitation(book, "numeric", { number: 3 });
assert.deepEqual(r, { inText: "[3], pp. 12\u201315", reference: "[3] Smith, J. A. 2020. On Things. pp. 12\u201315.", issues: [] });
assert.equal(formatCitation({ ...book, pages: null }, "numeric", { number: 10 }).inText, "[10]");
for (const n of [undefined, 0, -1, 1.5, Number.NaN]) {
  const bad = formatCitation(book, "numeric", { number: n as number });
  assert.equal(bad.inText.startsWith("[?]"), true);
  assert.ok(bad.issues.includes("invalid-number"));
}

// Organization author, no given-name initials, and editors only.
r = formatCitation({ authors: [{ organization: "World Health Organization" }], year: 2019, title: "Report" }, "author-date");
assert.deepEqual(r, { inText: "(World Health Organization 2019)", reference: "World Health Organization (2019). Report.", issues: [] });
r = formatCitation({ editors: [{ family: "Lee", given: "Min Jun" }], year: 2001, title: "Essays" }, "author-date");
assert.equal(r.reference, "Lee, M. J. (Ed.) (2001). Essays.");
assert.equal(formatCitation({ editors: [{ family: "A" }, { organization: "B Press" }], title: "T" }, "author-date").reference, "A, & B Press (Eds.) (n.d.). T.");
// Authors win over editors.
assert.equal(formatCitation({ ...book, editors: [{ family: "Ed" }] }, "author-date").reference.includes("Ed"), false);
// Family name without given name.
assert.equal(formatCitation({ authors: [{ family: "Plato" }], year: 1, title: "T" }, "author-date").reference, "Plato (1). T.");

// No author: the title leads the in-text citation.
r = formatCitation({ title: "Anonymous Work", year: 1999 }, "author-date");
assert.deepEqual(r, { inText: "(Anonymous Work 1999)", reference: "(1999). Anonymous Work.", issues: [] });

// Unknown date.
for (const year of [undefined, null]) assert.equal(formatCitation({ ...book, year }, "author-date").inText, "(Smith n.d., pp. 12\u201315)");
for (const year of [0, -5, 10000, 2000.5, Number.NaN]) {
  const bad = formatCitation({ ...book, year: year as number }, "author-date");
  assert.equal(bad.inText.includes("n.d."), true);
  assert.ok(bad.issues.includes("invalid-number"));
}
assert.equal(formatCitation({ ...book, year: 1 }, "author-date").inText.includes("Smith 1,"), true);
assert.equal(formatCitation({ ...book, year: 9999 }, "author-date").inText.includes("9999"), true);

// Pages: single, same start and end, reversed, junk.
assert.equal(formatCitation({ ...book, pages: { start: 7 } }, "author-date").inText, "(Smith 2020, p. 7)");
assert.equal(formatCitation({ ...book, pages: { start: 7, end: 7 } }, "author-date").inText, "(Smith 2020, p. 7)");
for (const pages of [{ start: 9, end: 3 }, { start: 0 }, { start: 1.5 }, { start: 1, end: 0 }, { start: Number.NaN }]) {
  const bad = formatCitation({ ...book, pages }, "author-date");
  assert.equal(bad.inText, "(Smith 2020)");
  assert.ok(bad.issues.includes("invalid-number"));
}

// Missing title and invalid names are reported, never thrown.
assert.ok(formatCitation({ ...book, title: "  " }, "author-date").issues.includes("missing-title"));
assert.equal(formatCitation({ ...book, title: "  " }, "author-date").reference, "Smith, J. A. (2020). pp. 12\u201315.");
r = formatCitation({ ...book, authors: [{ family: " " }, null as never, { organization: "" }, { family: "Ok" }] }, "author-date");
assert.deepEqual(r.issues, ["invalid-name"]);
assert.equal(r.inText, "(Ok 2020, pp. 12\u201315)");
assert.doesNotThrow(() => formatCitation(null as never, "numeric"));

assert.equal(formatCitation({ authors: [{ family: "Sartre", given: "Jean-Paul" }], year: 1943, title: "T" }, "author-date").reference, "Sartre, J. P. (1943). T.");
assert.equal(formatCitation({ authors: [{ family: "X", given: "\u{1D49C}bc" }], year: 1, title: "T" }, "author-date").reference, "X, \u{1D49C}. (1). T.");

// Bidirectional text: RTL names and titles are isolated, Latin ones are not, marks cannot be injected.
r = formatCitation({ authors: [{ family: "כהן", given: "דוד" }], year: 2021, title: "ספר Genesis" }, "author-date");
assert.equal(r.inText, `(${F}כהן${P} 2021)`);
assert.equal(r.reference, `${F}כהן, ד.${P} (2021). ${F}ספר Genesis${P}.`);
assert.equal(formatCitation({ authors: [{ family: "Ω", given: "Ἀλέξανδρος" }], title: "T" }, "author-date").reference, "Ω, Ἀ. (n.d.). T.");
r = formatCitation({ authors: [{ family: "כהן" }, { family: "Smith" }], year: 2021, title: "T" }, "numeric", { number: 1 });
assert.equal(r.reference, `[1] ${F}כהן${P}, & Smith. 2021. T.`);
const injected = formatCitation({ authors: [{ family: "A\u202Eb\u200F\u2066c\u0000d" }], year: 2000, title: "T\u202B" }, "author-date");
assert.ok(!/[\u202A-\u202E\u200E\u200F\u2066\u2067\u0000]/u.test(injected.inText + injected.reference));
assert.equal(injected.inText, "(A b c d 2000)");
// Hebrew points and Arabic stay intact.
assert.ok(formatCitation({ title: "בְּרֵאשִׁית" }, "author-date").reference.includes("בְּרֵאשִׁית"));
assert.ok(formatCitation({ title: "العربية" }, "author-date").reference.includes(`${F}العربية${P}`));

// Whitespace collapses; input is not mutated.
assert.equal(formatCitation({ title: "A \n  B" }, "author-date").reference, "(n.d.). A B.");
const snap = JSON.stringify(book); formatCitation(book, "numeric", { number: 1 }); assert.equal(JSON.stringify(book), snap);

console.log("citation formatting verified");
