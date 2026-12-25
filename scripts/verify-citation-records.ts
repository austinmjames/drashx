// Claude (#156): synthetic tests for the citation record validator and normalizer.
import { CITATION_LIMITS, normalizeCitation, normalizeCitations } from "../lib/citation-records";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const j = (value: unknown) => JSON.stringify(value);
const codes = (raw: unknown) => normalizeCitation(raw).issues.map(i => i.code + (i.field ? `:${i.field}` : "")).join();
const book = (over: Record<string, unknown> = {}) => ({ kind: "book", title: "A Synthetic Commentary", authors: ["Ada Reed"], year: 1999, publisher: "Example Press", ...over });
const article = (over: Record<string, unknown> = {}) => ({ kind: "article", title: "On Synthetic Verses", authors: ["Ada Reed"], year: 2020, containerTitle: "Journal of Tests", ...over });
const web = (over: Record<string, unknown> = {}) => ({ kind: "web", title: "A Test Page", url: "https://example.test/page", accessed: "2026-01-31", ...over });

// Complete records of each kind, in fixed key order.
const b = normalizeCitation(book({ isbn: "978-0-306-40615-7", place: "Testville", edition: "2nd" }));
assert(b.record !== null && b.complete && !b.issues.length && !b.missing.length, "complete book");
assert(j(Object.keys(b.record)) === j(["id", "kind", "title", "authors", "year", "publisher", "place", "edition", "isbn"]), "fixed key order");
assert(b.record.isbn === "9780306406157", "isbn formatting canonicalised");
assert(normalizeCitation(article({ doi: "10.1000/xyz123", volume: "4", issue: "2", pages: "10-20" })).complete, "complete article");
assert(normalizeCitation(web({ siteName: "Example" })).complete, "complete web source");

// Incomplete is not invalid.
const incomplete = normalizeCitation({ kind: "book", title: "Only a title" });
assert(incomplete.record !== null && !incomplete.complete && j(incomplete.missing) === j(["authors", "publisher", "year"]) && !incomplete.issues.length, "book missing recommended fields");
assert(j(normalizeCitation({ kind: "article", title: "T" }).missing) === j(["authors", "containerTitle", "year"]), "article missing fields");
assert(j(normalizeCitation({ kind: "web", title: "T" }).missing) === j(["url", "accessed"]), "web missing fields");
assert(j(normalizeCitation(book({ authors: [], year: undefined })).missing) === j(["authors", "year"]), "empty authors and no year are missing");

// Invalid input.
for (const bad of [null, undefined, 5, "x", []]) assert(codes(bad) === "invalid-record:record", `bad record ${String(bad)}`);
for (const kind of ["", "Book", "video", 5, undefined]) assert(codes({ kind, title: "T" }) === "invalid-kind:kind", `bad kind ${String(kind)}`);
for (const title of ["", "   ", undefined, null]) assert(codes(book({ title })) === "blank-title:title", `blank title ${String(title)}`);
assert(codes(book({ title: 5 })) === "invalid-value:title", "non-string title");
assert(codes(book({ title: "a\u0000b" })) === "control-characters:title", "control chars in title");
assert(normalizeCitation(book({ title: "x".repeat(500) })).record !== null && codes(book({ title: "x".repeat(501) })) === "too-long:title", "title limit 500");
assert(codes(book({ publisher: "x".repeat(251) })) === "too-long:publisher", "text limit 250");

// Years.
for (const y of [1, 2026, 9999, "1999", " 33 "]) assert(!codes(book({ year: y })), `year ${String(y)}`);
for (const y of [0, -5, 10000, 1.5, NaN, "19x9", "12345", true, {}]) assert(codes(book({ year: y })) === "invalid-year:year", `bad year ${String(y)}`);
assert(normalizeCitation(book({ year: "1999" })).record?.year === 1999 && normalizeCitation(book({ year: "" })).record?.year === undefined, "year string coerced, blank absent");

// Identifiers.
assert(!codes(book({ isbn: "0-306-40615-2" })) && !codes(book({ isbn: "080442957X" })) && !codes(book({ isbn: "978 0 306 40615 7" })), "valid ISBN-10, ISBN-10 with X and spaced ISBN-13");
assert(codes(book({ isbn: "978-0-306-40615-8" })) === "invalid-isbn:isbn" && codes(book({ isbn: "12345" })) === "invalid-isbn:isbn", "bad ISBN checksum or length");
assert(!codes(article({ doi: "10.1000/abc.def-1" })) && codes(article({ doi: "doi:10.1000/x" })) === "invalid-doi:doi" && codes(article({ doi: "10.12/x" })) === "invalid-doi:doi", "doi shape");
for (const url of ["https://example.test", "http://example.test/a?b=c#d", "https://example.test/ב?q=בראשית"]) assert(!codes(web({ url })), `url ${url}`);
for (const url of ["javascript:alert(1)", "ftp://example.test", "//example.test", "example.test", "https://user:pw@example.test", "https://exa mple.test", "data:text/html,x", "https://"]) assert(codes(web({ url })) === "invalid-url:url", `bad url ${url}`);
assert(!codes(web({ accessed: "2024-02-29" })) && codes(web({ accessed: "2023-02-29" })) === "invalid-date:accessed" && codes(web({ accessed: "2026-13-01" })) === "invalid-date:accessed" && codes(web({ accessed: "31/01/2026" })) === "invalid-date:accessed", "access date must be a real ISO date");

// Fields from another kind are rejected, not silently kept.
assert(codes(book({ doi: "10.1000/x" })) === "field-not-for-kind:doi" && codes(web({ publisher: "P" })) === "field-not-for-kind:publisher" && codes(article({ url: "https://example.test" })) === "field-not-for-kind:url", "cross-kind fields rejected");
assert(!codes(book({ doi: "", url: null })), "blank cross-kind fields ignored");

// Authors.
assert(j(normalizeCitation(book({ authors: ["  Ada   Reed ", "", "  ", "Ben  Ivri"] })).record?.authors) === j(["Ada Reed", "Ben Ivri"]), "authors trimmed, collapsed, blanks dropped, order kept");
assert(codes(book({ authors: "Ada Reed" })) === "invalid-value:authors" && codes(book({ authors: ["A", 5] })) === "invalid-value:authors", "authors must be a list of strings");
assert(!codes(book({ authors: Array.from({ length: 50 }, (_, i) => `N${i}`) })) && codes(book({ authors: Array.from({ length: 51 }, (_, i) => `N${i}`) })) === "too-many-authors:authors", "author count limit");
assert(codes(book({ authors: ["x".repeat(201)] })) === "too-long:authors", "author name limit");

// Lossless Unicode and RTL.
const heb = "בְּרֵאשִׁ֖ית בָּרָ֣א";
const greek = "Ἐν ἀρχῇ ἦν ὁ λόγος";
const uni = normalizeCitation({ kind: "book", title: ` ${heb} `, authors: ["\u200fמשה\u200f כהן", "Ἰωάννης"], publisher: greek, year: 1900 }).record!;
assert(uni.title === heb && uni.authors[0] === "\u200fמשה\u200f כהן" && uni.authors[1] === "Ἰωάννης" && uni.publisher === greek, "Hebrew, Greek, bidi marks and points kept exactly");
const reordered = "\u05d1\u05bc\u05b0\u05e8";
assert(normalizeCitation(book({ title: reordered })).record?.title === reordered, "combining marks are not reordered");
const note = "Line one\n\tindented  with   spaces \u200d.\n";
assert(normalizeCitation(book({ note })).record?.note === note && normalizeCitation(book({ note: "   \n" })).record?.note === undefined, "note exact, blank note dropped");
assert(codes(book({ note: "a\u0007b" })) === "control-characters:note" && codes(book({ note: "x".repeat(2001) })) === "too-long:note", "note controls and limit");
// Idempotent: normalizing a normalized record changes nothing.
for (const raw of [book({ isbn: "978-0-306-40615-7", note }), article({ doi: "10.1000/x" }), web(), { kind: "book", title: heb, authors: [" א  ב "] }]) {
  const once = normalizeCitation(raw).record!;
  assert(j(normalizeCitation(once).record) === j(once), "normalization is idempotent");
}

// Stable ids: same source gives the same id however it is typed; different sources differ.
const id = (raw: unknown) => normalizeCitation(raw).record?.id;
assert(/^cite-[0-9a-f]{14}$/.test(id(book())!), "id shape");
assert(id(book()) === id(book()) && id(book()) === id(book({ title: "  a   SYNTHETIC commentary ", authors: ["ada reed"], publisher: "Other Press", place: "X", note: "n" })), "spacing, case and unrelated fields do not change the id");
assert(id(book({ title: "é" })) === id(book({ title: "e\u0301" })) && id(book({ title: "\u200fבראשית\u200f" })) === id(book({ title: "בראשית" })), "Unicode form and direction marks do not change the id");
assert(id(book({ title: "B" })) !== id(book()) && id(book({ year: 2000 })) !== id(book()) && id(book({ authors: ["Ben Ivri"] })) !== id(book()) && id(book({ authors: ["Ada Reed", "Ben Ivri"] })) === id(book()), "title, year and first author matter; later authors do not");
assert(id(book({ isbn: "978-0-306-40615-7" })) !== id(book()) && id(web()) !== id(web({ url: "https://example.test/other" })) && id(article({ doi: "10.1000/a" })) !== id(article({ doi: "10.1000/b" })), "identifiers separate otherwise similar sources");
assert(id({ kind: "web", title: "Same", url: "https://example.test/x" }) !== id({ kind: "article", title: "Same" }), "kind is part of the id");

// Lists: duplicates, incomplete reporting, cap and order.
const list = normalizeCitations([book(), web(), book({ title: " a synthetic  commentary " }), { kind: "book" }, { kind: "web", title: "No url" }, null]);
assert(j(list.records.map(r => r.kind)) === j(["book", "web", "web"]), "valid records kept in order, duplicates dropped");
assert(j(list.issues.map(i => [i.index, i.code])) === j([[2, "duplicate-citation"], [3, "blank-title"], [5, "invalid-record"]]), "issues carry positions");
assert(list.incomplete.length === 1 && j(list.incomplete[0].missing) === j(["url", "accessed"]), "incomplete records reported with what is missing");
assert(normalizeCitations("x").issues[0].index === -1 && normalizeCitations([]).records.length === 0, "non-list and empty list");
const many = normalizeCitations(Array.from({ length: CITATION_LIMITS.records + 3 }, (_, i) => book({ title: `T${i}` })));
assert(many.records.length === CITATION_LIMITS.records && j(many.issues) === j([{ index: CITATION_LIMITS.records, code: "too-many-records" }]), "record cap reported once");

// Issues never echo submitted text; input is never mutated; unknown fields are dropped.
const secret = normalizeCitation({ kind: "book", title: "SECRET-שלום", isbn: "SECRET-ISBN", year: "SECRET", note: "x\u0000" });
assert(!/SECRET|שלום/.test(j(secret)) && secret.record === null, "issues carry codes and fields only");
const frozen = Object.freeze({ ...book(), authors: Object.freeze(["Ada Reed"]), extra: "<script>" });
assert(!("extra" in normalizeCitation(frozen).record!) && j(normalizeCitation(frozen)) === j(normalizeCitation(frozen)), "deterministic; unknown fields dropped");

// Added after mutation review.
assert(codes(book({ isbn: "0-306-40615-3" })) === "invalid-isbn:isbn" && codes(book({ isbn: "080442957Y" })) === "invalid-isbn:isbn", "bad ISBN-10 checksum");
assert(normalizeCitation(book({ title: "two\nlines\tand   gaps" })).record?.title === "two lines and gaps" && normalizeCitation(book({ publisher: "a\r\nb" })).record?.publisher === "a b", "newlines and tabs in single-line fields collapse to one space");
const kindIds = new Set(["book", "article", "web"].map(kind => id({ kind, title: "Same" })));
assert(kindIds.size === 3, "same title with no identifier still differs by kind");
const spread = new Set(Array.from({ length: 5000 }, (_, i) => id(book({ title: `Title ${i}` }))));
assert(spread.size === 5000, "5000 different titles give 5000 different ids");
assert(new Set([...spread].map(x => x!.slice(-8))).size > 4990, "both halves of the hash vary");
assert(j(Object.keys(normalizeCitation(web({ siteName: "S", note: "n", year: 2001 })).record!)) === j(["id", "kind", "title", "authors", "year", "url", "accessed", "siteName", "note"]), "key order is fixed whatever the input order");
assert(j(Object.keys(normalizeCitation({ siteName: "S", accessed: "2026-01-01", url: "https://example.test", title: "T", kind: "web" }).record!)) === j(["id", "kind", "title", "authors", "url", "accessed", "siteName"]), "input key order does not matter");
assert(!codes(web({ accessed: "2026-12-31" })) && codes(web({ accessed: "2026-04-31" })) === "invalid-date:accessed" && codes(web({ accessed: "2026-00-10" })) === "invalid-date:accessed" && codes(web({ accessed: "2026-05-00" })) === "invalid-date:accessed", "month and day overflow rejected");

console.log("citation record checks passed");
