import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { normalizeCitations } from "../lib/citation-records";
import { withBookApparatus } from "../lib/book-apparatus";
import { defaultsForExport, parseExportOptions } from "../lib/project-export-options";
import { applyLayout, layoutSettings, normalizeDocument, parseDocument, readingLanguage, textDirection, type DocumentKind } from "../lib/project-tools";
import { bibliographySection, formatSources } from "../lib/source-formatting";
import { revisionChanges } from "../lib/revision-changes";
import { compareRevisions } from "../lib/revision-comparison";
import { checkTerms } from "../lib/term-check";
import { REVIEW_STATES, availableReviewActions, transitionReview, type ReviewAction, type ReviewCapability } from "../lib/review-transitions";

// Stored documents: valid bodies pass twice unchanged; every kind refuses junk in plain words.
const options = defaultsForExport("Synthetic", [1]);
const samples: Record<DocumentKind, unknown[]> = {
  sources: [{ kind: "book", title: "Ich und Du", authors: ["Buber, Martin"], year: 1923, publisher: "Insel", place: "Leipzig" }, { kind: "article", title: "עיונים", authors: ["כהן, דוד"], containerTitle: "תרביץ", volume: "4", issue: "2", pages: "1-20", year: 1990 }, { kind: "web", title: "Leningrad Codex", authors: ["Archive"], url: "https://example.org/a?b=1&c=2", accessed: "2026-12-01" }],
  glossary: [{ id: "g-1", term: "חֶסֶד", translation: "steadfast love; kindness", locale: "he" }],
  style_guide: [{ language: "grc", term: "λόγος", rendering: "Word" }],
  outline: [{ id: "a", parentId: null, sortOrder: 0, title: "Part one" }, { id: "b", parentId: "a", sortOrder: 0, title: "מבוא" }],
  layouts: [{ id: "l-1", name: "Study edition", settings: layoutSettings(options) }],
  alignment: [{ source: ["בְּרֵאשִׁית", "בָּרָא"], target: ["In", "the", "beginning"], links: [{ id: "w-0", source: [{ start: 0, end: 0 }], target: [{ start: 0, end: 2 }] }] }],
};
for (const [kind, body] of Object.entries(samples) as [DocumentKind, unknown[]][]) {
  const first = normalizeDocument(kind, body);
  assert.equal(first.problem, null, kind);
  assert.deepEqual(normalizeDocument(kind, JSON.parse(JSON.stringify(first.body))), first, `${kind} is stable`);
  assert.equal(parseDocument(kind, { canEdit: true, revision: 3, body: first.body })?.revision, 3);
  for (const bad of [null, {}, [null], ["text"], [{}]]) assert(normalizeDocument(kind, bad).problem?.endsWith("."), `${kind} refuses ${JSON.stringify(bad)}`);
  assert.equal(parseDocument(kind, { canEdit: true, revision: 1, body: [{ broken: true }] }), null, "unreadable is not empty");
}
assert(normalizeDocument("layouts", [samples.layouts[0], { ...(samples.layouts[0] as object), id: "l-2", name: "study EDITION" }]).problem);
assert(normalizeDocument("sources", [samples.sources[0], samples.sources[0]]).problem);

// Templates change the page design and nothing else.
const design = layoutSettings({ ...options, trim: 1, margins: "minimal", commentaryColumns: 1, verseLayout: "parallel" });
const mine = { ...options, bookIds: [1], fields: { ...options.fields, isbn: "x" }, contentsPage: true };
const applied = applyLayout(mine, design);
assert.deepEqual([applied.trim, applied.margins, applied.verseLayout, applied.fields.isbn, applied.bookIds, applied.contentsPage], [1, "minimal", "parallel", "x", [1], true]);
assert.equal(applyLayout(applied, layoutSettings(options)).verseLayout, "study-facing", "new Study Edition template restores the requested default");
const { verseLayout: legacyLayout, ...legacySettings } = layoutSettings(options);
assert.equal(legacyLayout, "study-facing");
assert.equal(applyLayout(applied, legacySettings).verseLayout, undefined, "legacy templates still clear an explicit language layout");

// Bibliography: sorted, numbered in print order, markup-safe, and never double punctuated.
const { records } = normalizeCitations(samples.sources);
const dated = formatSources(records, "author-date"), numbered = formatSources(records, "numeric");
assert.equal(dated.find(row => row.source.kind === "book")?.reference, "Buber, M. (1923). Ich und Du. Leipzig: Insel.");
assert.deepEqual(numbered.map(row => row.inText), ["[1]", "[2]", "[3]"]);
const section = bibliographySection(records, "author-date")!;
assert.equal(section.blocks.length, 4);
assert(section.blocks.some(block => block.html.includes("b=1&amp;c=2")) && section.blocks.some(block => /lang="he"/u.test(block.html)));
assert.equal(bibliographySection([], "numeric"), null);
const chapter = { title: "Genesis", folio: "arabic" as const, startOnRecto: true, chapter: 1, blocks: [{ html: "<h1>Genesis</h1>", notes: [] }] };
const book = withBookApparatus([chapter], { ...options, contentsPage: true, bibliography: "numeric" }, records);
assert.deepEqual(book.map(part => part.title), ["Contents", "Genesis", "Bibliography"]);
assert(book[0].blocks.some(block => block.html.includes("Bibliography")));
assert.deepEqual(withBookApparatus([chapter], options, records).map(part => part.title), ["Genesis"], "off unless chosen");
const books = [{ id: 1, title: "Genesis", osis: "Gen", chapterCount: 50, sort: 1, work: 1, language: "he" }] as never;
const parsed = parseExportOptions({ ...options, bibliography: "numeric" }, books);
assert(typeof parsed !== "string" && parsed.bibliography === "numeric");
assert.equal(typeof parseExportOptions({ ...options, bibliography: "mla" }, books), "string");

// Terms: pointing and prefixes do not hide a match; endings, alternatives and exact case are respected.
const verse = (ref: string, translation: string, original = "כִּי לְעוֹלָם חַסְדּוֹ", lemmas = ["חֶסֶד"]) => ({ ref, translation, original, lemmas, language: "he" });
const rule = { term: "חסד", rendering: "steadfast love; kindness", language: "he" };
assert.deepEqual(checkTerms([rule], [verse("Ps 1", "His kindnesses last"), verse("Ps 2", "his mercy lasts"), verse("Ps 3", ""), verse("Ps 4", "no term", "אור", ["אוֹר"])])[0].refs, ["Ps 2"]);
assert.deepEqual(checkTerms([rule, { ...rule, rendering: "mercy" }], [verse("Ps 2", "his mercy lasts")]), [], "a second context widens what is accepted");
assert.equal(checkTerms([{ ...rule, rendering: "LORD", exact: true }], [verse("Ps 5", "the lord")]).length, 1);
assert.deepEqual(checkTerms([{ ...rule, language: "grc" }], [verse("Ps 2", "his mercy")]), []);

// The catalog's own language codes: Biblical Hebrew is stored as "hbo" and still matches Hebrew rules.
const schema = readFileSync("supabase/migrations/20261212120000_core_schema.sql", "utf8");
assert(schema.includes("'hbo'") && schema.includes("'grc'"));
assert.deepEqual([readingLanguage("hbo"), readingLanguage("grc"), textDirection("hbo"), textDirection("grc")], ["he", "grc", "rtl", "ltr"]);
assert(readFileSync("lib/project-tools-server.ts", "utf8").includes("language: readingLanguage(book.language)"));

// The database's review rules and the shared TypeScript rules cannot drift apart.
const sql = readFileSync("supabase/migrations/20261224211000_project_tools.sql", "utf8");
const rows = [...sql.matchAll(/\('([a-z-]+)','([a-z_]+)','([a-z_]+)','(edit|approve)'\)/gu)].map(match => match.slice(1));
assert.equal(rows.length, 6);
const approver: ReviewCapability[] = ["edit", "review", "manage"];
for (const [action, from, to, needs] of rows) {
  const state = REVIEW_STATES.find(value => value === from)!;
  const moved = transitionReview({ state, revision: 2 }, action as ReviewAction, approver, 2);
  assert(moved.ok && moved.to === to, action);
  assert.equal(availableReviewActions(state, ["edit"]).includes(action as ReviewAction), needs === "edit", action);
}
// People read whole changed words, in both directions of text, and nothing is lost.
const wording = compareRevisions("The first word is רֵאשִׁית here.", "The opening word is בְּרֵאשִׁית here.", "word");
assert.deepEqual(wording.segments.map(part => [part.op, part.text]), [["equal", "The "], ["delete", "first "], ["insert", "opening "], ["equal", "word is "], ["delete", "רֵאשִׁית "], ["insert", "בְּרֵאשִׁית "], ["equal", "here."]]);
// Version comparison: each part that differs, footnotes by number, and formatting-only edits.
const text = (value: string, mark?: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: value, ...(mark ? { marks: [{ type: mark }] } : {}) }] }] });
const older = { title: null, body: "Light{{fn:1}}", document: text("Light"), style: "note", end: null, notes: [{ sort_order: 1, body: "First" }] };
assert.deepEqual(revisionChanges(older, { ...older, title: "אור", body: "Lamp{{fn:1}}", notes: [{ sort_order: 1, body: "First" }, { sort_order: 2, body: "Second" }] }).changes,
  [{ label: "Title", before: "", after: "אור" }, { label: "Text", before: "Light[1]", after: "Lamp[1]" }, { label: "Footnote 2", before: "", after: "Second" }]);
assert.deepEqual(revisionChanges(older, structuredClone(older)), { changes: [], formatting: false });
assert.deepEqual(revisionChanges(older, { ...older, document: text("Light", "bold") }), { changes: [], formatting: true });
assert.deepEqual(revisionChanges(older, { ...older, style: "callout" }), { changes: [], formatting: true });
// Outline sections can name the chapter they cover. Older sections are unchanged, and a broken link is refused.
const planned = { id: "a", parentId: null, sortOrder: 0, title: "Part one" };
assert.deepEqual(normalizeDocument("outline", [planned]).body, [planned]);
assert.deepEqual(normalizeDocument("outline", [{ ...planned, book: "genesis", chapter: 1, extra: 1 }]).body, [{ ...planned, book: "genesis", chapter: 1 }]);
for (const bad of [{ book: "genesis" }, { chapter: 1 }, { book: "../x", chapter: 1 }, { book: "genesis", chapter: 0 }, { book: "genesis", chapter: 1.5 }, { book: "genesis", chapter: "1" }]) assert(normalizeDocument("outline", [{ ...planned, ...bad }]).problem, JSON.stringify(bad));
console.log("Project tools: documents, templates, bibliography, term checks and review rules passed.");
