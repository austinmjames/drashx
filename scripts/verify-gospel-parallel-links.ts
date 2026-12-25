import assert from "node:assert/strict";
import { sortGospelParallels, validateGospelParallels } from "../lib/gospel-parallel-links";

const link = (id: string, passages: unknown, extra: Record<string, unknown> = {}) => ({ id, passages, source: "synthetic fixture", uncertainty: "probable", ...extra });
const codes = (input: unknown, options?: Parameters<typeof validateGospelParallels>[1]) => validateGospelParallels(input, options).issues.map(i => `${i.index}:${i.code}${i.passage === undefined ? "" : `:${i.passage}`}`);

// Valid link: passages are sorted into Gospel order, keys canonical, metadata carried as given.
let out = validateGospelParallels([link("baptism", ["Luke 3:21", "Matt 3:13-17", "Mark 1:9"], { uncertainty: "certain", note: "supplied" })]);
assert.deepEqual(out.issues, []);
const l = out.links[0];
assert.deepEqual(l.passages.map(p => p.key), ["Matt 3:13-17", "Mark 1:9-9", "Luke 3:21-21"]);
assert.deepEqual([l.id, l.source, l.uncertainty, l.note, l.crossesChapters], ["baptism", "synthetic fixture", "certain", "supplied", true]);
assert.equal("note" in validateGospelParallels([link("x", ["Matt 1:1", "Luke 1:1"])]).links[0], false);
// Alias spellings resolve through the shared parser; John is a Gospel too.
assert.deepEqual(validateGospelParallels([link("j", ["Matthew 3:13", "Jn 1:29"])]).links[0].passages.map(p => p.key), ["Matt 3:13-13", "John 1:29-29"]);

// Links crossing chapters: flagged by whether passages span different chapters, not by range syntax.
assert.equal(validateGospelParallels([link("a", ["Matt 3:13", "Mark 1:9"])]).links[0].crossesChapters, true);
assert.equal(validateGospelParallels([link("b", ["Matt 3:1", "Matt 3:5"])]).links[0].crossesChapters, false);
assert.equal(validateGospelParallels([link("c", ["Matt 3:1", "Matt 4:1"])]).links[0].crossesChapters, true);
// A single range cannot itself cross chapters (the shared parser has no such form).
assert.deepEqual(codes([link("d", ["Matt 3:13-4:2", "Mark 1:9"])]), ["0:invalid-passage:0"]);

// Missing targets: judged against the verses the reader has, every verse of a range.
const have = new Set(["Matt 3:13", "Matt 3:14", "Matt 3:15", "Mark 1:9", "Luke 3:21"]);
assert.deepEqual(codes([link("e", ["Matt 3:13-15", "Mark 1:9"])], { available: have }), []);
assert.deepEqual(codes([link("e", ["Matt 3:13-16", "Mark 1:9"])], { available: have }), ["0:missing-target"]);
assert.deepEqual(codes([link("e", ["Matt 3:13", "Mark 1:10"])], { available: have }), ["0:missing-target"]);
assert.deepEqual(codes([link("e", ["Matt 3:13", "John 1:1"])], { available: have }), ["0:missing-target"]);
assert.deepEqual(validateGospelParallels([link("e", ["Matt 3:13", "Mark 1:10"])], { available: have }).links, []);
assert.deepEqual(codes([link("e", ["Matt 3:13", "Mark 1:10"])], { available: new Set() }), ["0:missing-target"]);
assert.deepEqual(codes([link("e", ["Matt 3:13", "Mark 1:10"])]), []);
// Targets that cannot be parsed at all, or are not verse-level Gospel anchors.
assert.deepEqual(codes([link("f", ["Matt 3:13", "Mark 99:99x"])]), ["0:invalid-passage:1"]);
assert.deepEqual(codes([link("f", ["Matt 3:13", "Gen 1:1"])]), ["0:not-a-gospel-verse:1"]);
assert.deepEqual(codes([link("f", ["Matt", "Mark 1"])]), ["0:not-a-gospel-verse:0", "0:not-a-gospel-verse:1"]);
assert.deepEqual(codes([link("f", ["Matt 3:13", 5, null])]), ["0:invalid-passage:1", "0:invalid-passage:2"]);
assert.deepEqual(codes([link("f", ["Matt 3:17-13", "Mark 1:9"])]), ["0:reversed-range:0"]);
assert.deepEqual(codes([link("f", ["Matt 3:13-13", "Mark 1:9-9"])]), []);

// Passage counts and duplicates.
for (const passages of [[], ["Matt 3:13"], "Matt 3:13", undefined, Array(9).fill("Matt 3:13")]) assert.deepEqual(codes([link("g", passages)]), ["0:too-few-passages"]);
assert.deepEqual(codes([link("g", ["Matt 3:13", "Matthew 3:13"])]), ["0:duplicate-passage"]);
assert.equal(validateGospelParallels([link("g", Array.from({ length: 8 }, (_, i) => `Matt 3:${i + 1}`))]).links.length, 1);
// Duplicate links (same passage set, any order) and duplicate ids; the first one wins.
out = validateGospelParallels([link("a", ["Matt 3:13", "Mark 1:9"]), link("b", ["Mark 1:9", "Matt 3:13"]), link("a", ["Matt 4:1", "Mark 1:12"])]);
assert.deepEqual(out.issues.map(i => `${i.index}:${i.code}`), ["1:duplicate-link", "2:duplicate-id"]);
assert.deepEqual(out.links.map(x => x.id), ["a"]);
// Different passage sets that share a passage are different links (nothing is inferred or merged).
assert.equal(validateGospelParallels([link("a", ["Matt 3:13", "Mark 1:9"]), link("b", ["Matt 3:13", "Luke 3:21"])]).links.length, 2);
assert.equal(validateGospelParallels([link("a", ["Matt 3:13", "Mark 1:9"]), link("b", ["Mark 1:9", "Luke 3:21"])]).links.length, 2);

// Metadata.
for (const id of ["", "  ", 5, undefined, "x".repeat(65)]) assert.deepEqual(codes([link(id as string, ["Matt 3:13", "Mark 1:9"])]), ["0:invalid-id"], String(id));
for (const source of ["", " ", 5, undefined, "x".repeat(201)]) assert.deepEqual(codes([link("a", ["Matt 3:13", "Mark 1:9"], { source })]), ["0:invalid-source"], String(source));
assert.equal(validateGospelParallels([link("a", ["Matt 3:13", "Mark 1:9"], { source: "  trimmed  " })]).links[0].source, "trimmed");
for (const uncertainty of ["sure", "", "Certain", 1, undefined]) assert.deepEqual(codes([link("a", ["Matt 3:13", "Mark 1:9"], { uncertainty })]), ["0:invalid-uncertainty"], String(uncertainty));
for (const level of ["certain", "probable", "possible", "disputed"]) assert.deepEqual(codes([link("a", ["Matt 3:13", "Mark 1:9"], { uncertainty: level })]), []);
for (const note of [5, "x".repeat(201)]) assert.deepEqual(codes([link("a", ["Matt 3:13", "Mark 1:9"], { note })]), ["0:invalid-note"]);
assert.deepEqual(codes([link("a", ["Matt 3:13", "Mark 1:9"], { note: "" })]), []);
// Several problems in one link are all reported.
assert.deepEqual(codes([link("", ["Matt 3:13"], { source: "", uncertainty: "no" })]), ["0:invalid-id", "0:invalid-source", "0:invalid-uncertainty", "0:too-few-passages"]);

// Containers and records.
assert.deepEqual(validateGospelParallels("x"), { links: [], issues: [{ index: -1, code: "invalid-link" }] });
assert.deepEqual(codes([null, 5, [], "s"]), ["0:invalid-link", "1:invalid-link", "2:invalid-link", "3:invalid-link"]);
assert.deepEqual(validateGospelParallels([]), { links: [], issues: [] });
// Issues never echo input text.
assert.ok(!JSON.stringify(validateGospelParallels([link("SECRET-ID", ["Matt 3:13", "SECRET-REF"], { source: "" })]).issues).includes("SECRET"));

// Sort: Gospel order of the first passage, then later passages, then certainty, then id; input order is irrelevant.
const set = [
  link("z-john", ["John 1:29", "Matt 3:11"], { uncertainty: "possible" }),
  link("calm", ["Matt 8:23", "Mark 4:35", "Luke 8:22"]),
  link("baptism", ["Matt 3:13", "Mark 1:9"], { uncertainty: "certain" }),
  link("baptism-luke", ["Matt 3:13", "Mark 1:9", "Luke 3:21"]),
  link("baptism-doubt", ["Matt 3:13", "Mark 1:9"], { uncertainty: "disputed" }),
  link("baptism-also", ["Matt 3:13", "Mark 1:9"], { uncertainty: "certain" }),
];
// (baptism-also duplicates baptism's passages, so it is dropped as a duplicate link.)
const sorted = validateGospelParallels(set);
assert.deepEqual(sorted.issues.map(i => i.code), ["duplicate-link", "duplicate-link"]);
assert.deepEqual(sorted.links.map(x => x.id), ["z-john", "baptism", "baptism-luke", "calm"]);
const unique = set.filter(x => x.id !== "baptism-also" && x.id !== "baptism-doubt");
assert.deepEqual(validateGospelParallels([...unique].reverse()).links.map(x => x.id), validateGospelParallels(unique).links.map(x => x.id));
// Direct sort on valid links: same passages differ by certainty then id.
const v = (id: string, uncertainty: string) => validateGospelParallels([link(id, ["Matt 3:13", "Mark 1:9"], { uncertainty })]).links[0];
assert.deepEqual(sortGospelParallels([v("b", "certain"), v("a", "disputed"), v("c", "certain"), v("d", "probable")]).map(x => x.id), ["b", "c", "d", "a"]);
assert.deepEqual(sortGospelParallels([v("b", "certain"), v("a", "certain")]).map(x => x.id), ["a", "b"]);
const shortLink = validateGospelParallels([link("s", ["Matt 3:13", "Mark 1:9"])]).links[0];
const longLink = validateGospelParallels([link("l", ["Matt 3:13", "Mark 1:9", "Luke 3:21"])]).links[0];
assert.deepEqual(sortGospelParallels([longLink, shortLink]).map(x => x.id), ["s", "l"]);
const input = [shortLink, longLink]; sortGospelParallels(input); assert.deepEqual(input.map(x => x.id), ["s", "l"]);
// Gospel order beats alphabetical and numeric accidents: John after Luke, chapter 10 after chapter 9.
const order = validateGospelParallels([link("j", ["John 1:1", "John 1:5"]), link("lk", ["Luke 1:1", "Luke 1:5"]), link("m10", ["Matt 10:1", "Matt 10:5"]), link("m9", ["Matt 9:1", "Matt 9:5"])]);
assert.deepEqual(order.links.map(x => x.id), ["m9", "m10", "lk", "j"]);
assert.deepEqual(validateGospelParallels([link("a-wide", ["Matt 3:13-15", "Mark 1:9"]), link("z-narrow", ["Matt 3:13", "Mark 1:9"])]).links.map(x => x.id), ["z-narrow", "a-wide"]);
// Input is not mutated.
const raw = [link("a", ["Mark 1:9", "Matt 3:13"])]; const snap = JSON.stringify(raw); validateGospelParallels(raw); assert.equal(JSON.stringify(raw), snap);

console.log("gospel parallel links verified");
