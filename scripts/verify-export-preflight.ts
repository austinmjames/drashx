// Claude (#200): synthetic tests for the publishing preflight. Pages are measured in verify-export-preflight-pdf.mts.
import assert from "node:assert/strict";
import { contentPreflight, describePreflight, encodeNotices, exportPreflight, impossibleReference, pageNotices, pagePlace, problemPlaces, selectedBookIds } from "../lib/export-preflight";
import { ExportProblem, isPreflightNotice } from "../lib/export-problem";
import { parseReference } from "../lib/references";
import { sectionsForPrint } from "../lib/project-export-content";
import { hasPrintableChapter } from "../lib/project-export-options";
import type { ExportData } from "../lib/project-export-data";
import { defaultsForExport } from "../lib/project-export-options";


const chapterOf = (book: number, verses: { original?: string; translation?: string; notes?: unknown[] }[], extra: object = {}) => ({
  book: { id: book }, verses: verses.map(v => ({ original: v.original ?? "", translation: v.translation ?? "", notes: v.notes ?? [] })), ...extra,
});
const base = { ...defaultsForExport("Synthetic", [1, 2, 3]) };
const text = chapterOf(1, [{ original: "בְּרֵאשִׁית", translation: "In the beginning" }]);
const empty = (book: number) => chapterOf(book, [{}, {}]);

assert(JSON.stringify(exportPreflight({ chapters: [] }, base)) === JSON.stringify({ ok: false, findings: [{ code: "empty-manuscript" }] }), "no chapters is an empty manuscript");
assert(exportPreflight({ chapters: [empty(1), empty(2), empty(3)] }, base).findings[0]?.code === "empty-manuscript", "blank verses are an empty manuscript");

const full = exportPreflight({ chapters: [text, chapterOf(2, [{ translation: "x" }]), chapterOf(3, [{ original: "y" }])] }, base);
assert(full.ok && full.findings.length === 0, "complete selection passes");

const partial = exportPreflight({ chapters: [text, empty(2), chapterOf(3, [{ translation: "x" }])] }, base);
assert(!partial.ok && JSON.stringify(partial.findings) === JSON.stringify([{ code: "book-without-printable-content", position: 2 }]), "middle book flagged by position");
const missing = exportPreflight({ chapters: [text] }, base);
assert(JSON.stringify(missing.findings.map(f => f.code === "book-without-printable-content" && f.position)) === "[2,3]", "books with no chapters are flagged in order");

const originalOnly = { ...base, translation: false, bookIds: [1] };
assert(exportPreflight({ chapters: [chapterOf(1, [{ translation: "x" }])] }, originalOnly).findings[0]?.code === "empty-manuscript", "excluded translation does not count");
assert(exportPreflight({ chapters: [chapterOf(1, [{ translation: "x" }])] }, { ...base, original: false, bookIds: [1] }).ok, "included translation counts");
const noted = chapterOf(1, [{ notes: [{ marker: 1 }] }]);
assert(exportPreflight({ chapters: [noted] }, { ...base, bookIds: [1] }).ok, "notes count when commentary is on");
assert(!exportPreflight({ chapters: [noted] }, { ...base, commentary: false, bookIds: [1] }).ok, "notes do not count when commentary is off");
const articleOnly = chapterOf(1, [{}], { chapterIntros: [{ body: "a" }] });
assert(exportPreflight({ chapters: [articleOnly] }, { ...base, bookIds: [1] }).ok, "articles count when commentary is on");
assert(exportPreflight({ chapters: [articleOnly] }, { ...base, commentary: false, bookIds: [1] }).ok, "articles print whatever the commentary setting");

const book2 = { ...base, range: "book" as const, book: 2 };
assert(exportPreflight({ chapters: [text, chapterOf(2, [{ translation: "x" }])] }, book2).ok, "book range checks only the chosen book");
assert(exportPreflight({ chapters: [text] }, { ...base, range: "chapters", book: 2 }).findings[0]?.code === "empty-manuscript", "chapter range with nothing is empty");
assert(JSON.stringify(selectedBookIds({ range: "project", book: 0, bookIds: [3, 1, 3] })) === "[3,1]", "selection is ordered and deduplicated");

const secret = chapterOf(1, [{ original: "SECRET-HEBREW", translation: "SECRET-TEXT", notes: [{ body: "SECRET-REPLY" }] }]);
const run = () => JSON.stringify([exportPreflight({ chapters: [secret, empty(77)] }, { ...base, bookIds: [1, 77] }), exportPreflight({ chapters: [empty(77)] }, { ...base, bookIds: [77] })]);
assert(!/SECRET|77/.test(run()), "findings carry no text or ids");
assert(run() === run(), "deterministic");
exportPreflight(Object.freeze({ chapters: Object.freeze([Object.freeze(text)]) }), base);

// Advice text for the Export preview.
const emptyAdvice = describePreflight(exportPreflight({ chapters: [] }, base));
assert(emptyAdvice.blocking !== null && emptyAdvice.warnings.length === 0 && /cannot be built/.test(emptyAdvice.blocking), "empty selection blocks with an explanation");
assert(describePreflight({ ok: true, findings: [] }).blocking === null && describePreflight({ ok: true, findings: [] }).warnings.length === 0, "clean result has no advice");
const titled = describePreflight(partial, ["Genesis", "  Exodus \n title ", "Leviticus"]);
assert.deepEqual(titled, { blocking: null, warnings: [{ text: "Nothing to print with these settings, so left out:", places: [{ label: "Exodus title" }] }] }, "one notice names the empty book");
assert.equal(describePreflight(partial).warnings[0].places?.[0].label, "Book 2 in your selection", "falls back to the position");
assert.equal([...describePreflight(partial, ["a", "x".repeat(200)]).warnings[0].places![0].label].length, 80, "titles are kept short");
assert.deepEqual(describePreflight(missing).warnings.map(row => row.places?.map(place => place.label)), [["Book 2 in your selection", "Book 3 in your selection"]], "one notice lists every empty book, in order");

// Mixed selection on the real printable export model: one printable book, one empty book.
const bookRow = (id: number, title: string) => ({ id, title, osis: id === 1 ? "Gen" : "Exod", chapterCount: 1, sort: id, work: 1, language: "he" });
const mixed: ExportData = {
  title: "Synthetic mixed export", matter: [], notices: ["existing notice"],
  chapters: [
    { book: bookRow(1, "Genesis"), number: 1, verses: [{ label: "1", original: "בְּרֵאשִׁית", translation: "In the beginning", footnotes: [], notes: [] }] },
    { book: bookRow(2, "Exodus"), number: 1, verses: [{ label: "1", original: "", translation: "", footnotes: [], notes: [] }] },
  ],
} as unknown as ExportData;
const mixedOptions = { ...base, range: "project" as const, bookIds: [1, 2] };
const snapshot = JSON.stringify(mixed);
const sectionsBefore = JSON.stringify(sectionsForPrint({ ...mixed, chapters: mixed.chapters.filter(c => hasPrintableChapter(c, mixedOptions)) }, mixedOptions));
const mixedAdvice = describePreflight(exportPreflight(mixed, mixedOptions), selectedBookIds(mixedOptions).map(id => mixed.chapters.find(c => c.book.id === id)?.book.title));
assert(mixedAdvice.blocking === null && mixedAdvice.warnings.length === 1 && mixedAdvice.warnings[0].places?.[0].label === "Exodus", "mixed selection: warning for the empty book only");
assert(JSON.stringify(mixed) === snapshot, "advice never changes the export data or its notices");
const printable = mixed.chapters.filter(c => hasPrintableChapter(c, mixedOptions));
assert(printable.length === 1 && printable[0].book.id === 1, "the printable book still exports");
assert(JSON.stringify(sectionsForPrint({ ...mixed, chapters: printable }, mixedOptions)) === sectionsBefore, "print sections are identical with or without the preflight");
assert(!JSON.stringify(sectionsForPrint({ ...mixed, chapters: printable }, mixedOptions)).includes("Nothing to print"), "warnings never reach the PDF sections");

// Empty selection on the real model: every book empty, so the export is blocked with the explanation.
const allEmpty = { ...mixed, chapters: [mixed.chapters[1]] } as unknown as ExportData;
const blocked = describePreflight(exportPreflight(allEmpty, { ...mixedOptions, bookIds: [2] }), ["Exodus"]);
assert(blocked.blocking !== null && blocked.warnings.length === 0, "all-empty selection is blocked, with no per-book warnings");
assert(allEmpty.chapters.filter(c => hasPrintableChapter(c, mixedOptions)).length === 0, "and the route's own filter agrees nothing is printable");

// References: only a verse that no numbering has is called wrong.
const wrong = (text: string) => impossibleReference(parseReference(text)!, new Map([["Gen", 50], ["Tob", 14]]));
for (const text of ["Genesis 1:31", "Genesis 32:33", "Genesis 32:1", "Joel 2:32", "Joel 4:21", "Malachi 4:6", "Malachi 3:24", "Psalms 51:21", "Matthew 17:21", "Acts 19:41", "Romans 16:27", "Romans 14:26", "2 Corinthians 13:14", "3 John 1:15", "Revelation 12:18", "Genesis 5"]) assert(!wrong(text), `${text} exists`);
for (const text of ["Genesis 51:1", "Genesis 1:32", "Genesis 1:30-40", "Joel 5:1", "Malachi 4:7", "Matthew 29:1", "John 3:99"]) assert(wrong(text), `${text} does not exist`);

const doc = (...content: unknown[]) => ({ type: "doc", content: [{ type: "paragraph", content }] });
const words = (text: string) => ({ type: "text", text });
const link = (articleId: number, label: string) => ({ type: "articleReference", attrs: { articleId, label } });
const note = (body: string, body_doc?: unknown, extra: object = {}) => ({ id: 1, kind: "note", title: null, lemma: null, body, body_doc, commentary_footnotes: [], ...extra });
const genesis = { ...bookRow(1, "Genesis"), slug: "genesis" };
const written = (notes: unknown[], extra: object = {}) => ({ title: "Synthetic", matter: [], notices: [], articleIds: [5, 6], projectIntros: [{ key: "article:5", title: "Preface", body: "Opening." }],
  chapters: [{ book: genesis, number: 1, verses: [{ label: "3", original: "וַיֹּאמֶר", translation: "And God said", footnotes: [], notes }] }], ...extra }) as unknown as ExportData;
const context = { slug: "my-book", numbering: "hebrew" as const, options: { commentary: true, translation: true, sidenotes: true } };
const check = (data: ExportData, over: object = {}) => contentPreflight(data, { ...context, options: { ...context.options, ...over } }, [genesis]);

assert.deepEqual(check(written([note("See Genesis 1:1 and Joel 2:32.", doc(words("See Genesis 1:1 "), link(5, "Preface")))])), [], "correct writing has no warnings");
const [badReference] = check(written([note("See Genesis 1:99.")]));
assert.match(badReference.text, /do not exist/);
assert.deepEqual(badReference.places, [{ label: "Genesis 1:3 (Genesis 1:99)", href: "/projects/my-book/commentary/genesis/1?v=3#verse-number-3" }]);
assert.equal(check(written([note("Backwards Genesis 1:9-3.")])).length, 1, "a backwards range is reported");
assert.equal(check(written([note("", undefined, { commentary_footnotes: [{ sort_order: 1, body: "Cf. Genesis 60:1" }] })])).length, 1, "footnotes are checked");
assert.equal(check(written([note("", doc(words("Text"), { type: "footnoteReference", attrs: { body: "Cf. Genesis 60:1" } }))])).length, 1, "footnotes kept inside the text are checked");
assert.deepEqual(check(written([note("Genesis 1:1-2:3 and the ratio 5:3 at 11:59")])), [], "a range across chapters is valid");
for (const text of ["Genesis 1:1-2:26", "Genesis 1:32-2:3", "Genesis 49:1-51:2", "Genesis 2:3-1:1"]) assert.deepEqual(check(written([note(text)])).map(row => row.places?.[0].label), [`Genesis 1:3 (${text})`], `${text} is reported`);
{ // A range that cannot be read is not called a wrong one.
  const [row, ...more] = check(written([note("Gen 1:1-2:3a")]));
  assert.match(row.text, /^These passages cannot be read in full/u); assert.equal(row.places?.[0].label, "Genesis 1:3 (Gen 1:1-2:3a)"); assert.equal(more.length, 0);
}
assert.deepEqual(check(written([note("See Genesis 1:99.")]), { commentary: false }), [], "commentary that is not printed is not checked");
assert.deepEqual(check(written([note("See Genesis 1:99.", undefined, { kind: "sidenote" })]), { sidenotes: false }), [], "nor are sidenotes left out");
const links = check(written([note("", doc(link(9, "Old essay"), link(6, "Other essay")))]));
assert.deepEqual(links.map(row => row.places?.[0].label), ["Genesis 1:3 (Old essay)", "Genesis 1:3 (Other essay)"], "deleted and excluded articles are told apart");
assert.match(links[0].text, /deleted/); assert.match(links[1].text, /left out of this export/);
assert.deepEqual(check(written([note("", doc(link(9, "Old essay")))], { articleIds: undefined })), [], "no claim when the article list is unknown");
assert.match(check(written([note("A point{{fn:2}}", undefined, { commentary_footnotes: [{ sort_order: 1, body: "x" }] })]))[0].text, /footnote marker/);
assert.deepEqual(check(written([note("A point{{fn:1}}", undefined, { commentary_footnotes: [{ sort_order: 1, body: "x" }] })])), []);
assert.throws(() => check(written([note("", { type: "doc", content: [{ type: "image" }] })])), (error: unknown) => error instanceof ExportProblem && error.details.places?.[0].label === "Genesis 1:3");
assert.match(check(written([], { researchAppendices: [{ title: "Exodus route", blocks: [], sources: [], key: "map:x", revision: 1, empty: true }] }))[0].text, /only a title/);
assert.equal(check(written([], { projectIntros: [{ key: "article:5", title: "Preface", body: "Genesis 77:1" }] }))[0].places?.[0].href, "/projects/my-book/articles/5", "articles link to their editor");

// English numbering shows its own labels but links to the saved verse.
const joel = { ...genesis, id: 2, title: "Joel", slug: "joel", osis: "Joel" };
const english = written([], { chapters: [{ book: joel, number: 2, verses: [{ label: "28", reference: "2:28", original: "x", translation: "", footnotes: [], notes: [note("Genesis 60:1")] }] }] });
assert.deepEqual(contentPreflight(english, { ...context, numbering: "english" }, [genesis])[0].places, [{ label: "Joel 2:28 (Genesis 60:1)", href: "/projects/my-book/commentary/joel/3?v=1#verse-number-1" }]);

// Measured pages, private replies, and what fits in a response header.
const place = (finding: Parameters<typeof pagePlace>[0]) => pagePlace(finding, written([]), context);
const measured = pageNotices([{ kind: "gap", title: "Genesis", chapter: 1, verse: "3", page: 7 }, { kind: "long-note", title: "Preface", start: "Opening words", page: 2 }], place);
assert.deepEqual(measured.map(row => row.places?.[0].label), ["Preface (Opening words)", "Genesis 1:3, page 7"]);
const reply = written([{ ...note("Fine."), replies: [{ body: "SECRET-REPLY Genesis 99:1" }] }]);
assert.deepEqual(check(reply), [], "discussion replies are never read");
const many = Array.from({ length: 40 }, (_, i) => note("", doc(link(100 + i, "מאמר ארוך מאוד על פרשת בראשית " + i))));
const long = Array.from({ length: 6 }, () => check(written(many))[0]);
assert.equal(long[0].places?.length, 5); assert.equal(long[0].more, 35);
const header = encodeNotices(long, 3000);
assert(header.length <= 3000);
const decoded = JSON.parse(decodeURIComponent(header));
assert(decoded.length === 6 && decoded.every(isPreflightNotice) && decoded.every((row: { places: unknown[]; more: number }) => row.places.length + row.more === 40), "no place is dropped without being counted");
assert(!isPreflightNotice({ text: "x", places: [{ label: "x", href: "https://example.com" }] }), "only links inside projects");
assert.deepEqual(problemPlaces([{ label: "a" }, { label: "a" }]), { places: [{ label: "a" }] });

console.log("export preflight checks passed");
