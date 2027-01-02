import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { heldSourceNames, NEWER_SOURCES_OFFERED, normalizeCitations } from "../lib/citation-records";
import { bibliographyNotice, citedSources, withBookApparatus } from "../lib/book-apparatus";
import { defaultsForExport, parseExportOptions } from "../lib/project-export-options";
import { applyLayout, layoutSettings, normalizeDocument, parseDocument, readingLanguage, textDirection, type DocumentKind } from "../lib/project-tools";
import { bibliographyHtml, bibliographySection, formatSources, noteHtml, stylesOffered } from "../lib/source-formatting";
import { runsText, shortPages, sblCitation } from "../lib/sbl-citations";
import { changedPassages, parseArticleSuggestions } from "../lib/article-suggestions";
import { parseTranslationSuggestions, translationChanges } from "../lib/translation-suggestions";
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
  const unreadable = parseDocument(kind, { canEdit: true, revision: 1, body: [{ broken: true }] });
  if (kind === "sources") assert.deepEqual(unreadable, { canEdit: true, revision: 1, body: [], held: [{ broken: true }] }, "an unreadable source is held, not lost");
  else assert.equal(unreadable, null, "unreadable is not empty");
}
assert(normalizeDocument("layouts", [samples.layouts[0], { ...(samples.layouts[0] as object), id: "l-2", name: "study EDITION" }]).problem);
assert(normalizeDocument("sources", [samples.sources[0], samples.sources[0]]).problem);
{
  // Going back to this version after newer sources were saved (#156): what it understands round-trips whole, anything else is held back whole and nothing around it suffers.
  const newer = normalizeCitations([{ kind: "chapter", title: "An essay", authors: ["Reed, Ada"], containerTitle: "Collected", editors: ["Lee, Sam", "כהן, דוד"], translators: ["Ng, Bo"], series: "AB 3", pages: "1-9", publisher: "Press", year: 2016 }, { kind: "book", title: "Edited", authors: [], editors: ["Lee, Sam"], translators: ["Ng, Bo"], series: "AB 4", year: 1999 }]).records;
  assert.equal(newer.length, 2); const plain = normalizeCitations(samples.sources).records;
  const stored = (body: unknown[]) => parseDocument("sources", { canEdit: true, revision: 2, body: JSON.parse(JSON.stringify(body)) })!;
  assert.deepEqual(stored([...plain, ...newer]), { canEdit: true, revision: 2, body: [...plain, ...newer] });
  const future = [{ ...newer[0], id: "cite-x", title: "Later", chapterTitle: "?" }, { kind: "film", title: "A film" }, { kind: "book", title: "Bad year", year: 99999 }, { kind: "book", title: 7 }, null, { ...plain[0] }, { ...newer[1], id: "cite-future-key" }, { ...newer[1], series: null }];
  const mixed = stored([future[0], plain[0], ...future.slice(1), ...newer]);
  assert.deepEqual(mixed.body, [plain[0], ...newer]); assert.deepEqual(mixed.held, future, "held sources are untouched and in order, a repeat included");
  // Anything a save would rewrite is held: another id, or a known field written another way. Key order alone is not a change.
  const [one] = plain, alone = (row: object) => stored([row]);
  for (const row of [{ ...one, id: "cite-future-integrity-key" }, { ...one, series: null }, { ...one, note: "" }, { ...one, authors: { names: one.authors } }, { ...one, title: ` ${one.title}` }, { ...newer[1], year: "1999" }, { ...newer[1], editors: [" Lee, Sam"] }, { ...newer[1], isbn: "978-0-306-40615-7" }]) assert.deepEqual([alone(row).body, alone(row).held], [[], [row]], JSON.stringify(row));
  for (const row of [...plain, ...newer]) assert.deepEqual(alone(Object.fromEntries(Object.entries(row).reverse())).body, [row], "key order is not a change");
  assert.deepEqual(heldSourceNames([...mixed.held!, { title: "x".repeat(90) }, { title: " a\u0007  b " }]), ["Later", "A film", "Bad year", "Untitled source", "Untitled source", plain[0].title, "Edited", "Edited", "x".repeat(79) + "…", "a b"]);
  assert.equal(parseDocument("sources", { canEdit: true, revision: 1, body: {} }), null); assert.equal(stored([]).held, undefined);
  assert.equal(NEWER_SOURCES_OFFERED, true); assert.deepEqual(stylesOffered().map(s => s.value), ["author-date", "numeric", "sbl"]);
}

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

// Only cited sources (#157): the text that prints decides, wherever it prints.
const shelf = normalizeCitations([
  { kind: "book", title: "Ich und Du", authors: ["Buber, Martin"], year: 1923, publisher: "Insel" },
  { kind: "book", title: "Later work", authors: ["Buber, Martin"], year: 1932 },
  { kind: "article", title: "עיונים", authors: ["כהן, דוד"], containerTitle: "תרביץ", year: 1950 },
  { kind: "book", title: "Λόγος", authors: ["Ἰωάννης"], year: 1900 },
  { kind: "book", title: "Untitled hand", authors: [] },
  { kind: "book", title: "Pair", authors: ["Reed, Ada", "Lee, Sam"], year: 2010 },
]).records;
const inText = (title: string) => formatSources(shelf, "author-date").find(row => row.source.title === title)!;
const page = (html: string, notes: string[] = []) => [{ ...chapter, blocks: [...chapter.blocks, { html, notes }] }];
const cited = (sections: Parameters<typeof citedSources>[0]) => citedSources(sections, shelf).map(row => row.title);
for (const row of formatSources(shelf, "author-date")) {
  const safe = (text: string) => text.replace(/&/gu, "&amp;");
  assert.deepEqual(cited(page(`<p>A thought ${safe(row.inText)}.</p>`)), [row.source.title], `${row.source.title} in the text`);
  assert.deepEqual(cited(page("<p>A thought.</p>", [`<p>${safe(row.reference)}</p>`])), [row.source.title], `${row.source.title} in a footnote`);
}
assert.deepEqual(cited(page("<p>As he wrote (see Buber, 1923, p. 5; Reed &amp; Lee 2010).</p>")), ["Ich und Du", "Pair"], "pages, commas and several works in one note");
for (const text of ["Buber wrote in 1923.", "Buberman 1923", "Buber 19234", "Ich und Du", ""]) assert.deepEqual(cited(page(`<p>${text}</p>`)), [], text);
assert.deepEqual(cited(page(`<div class="verse">Buber 1923</div>`)), [], "Scripture is not a citation");
assert.deepEqual(cited(page(`<div class="verse">In the beginning</div>`, ["<p>(Buber 1923)</p>"])), ["Ich und Du"], "a translation footnote is");
// SBL (#156). The expected lines are what the public citation style library's own SBL style prints for the same works.
const sbl = normalizeCitations([
  { kind: "book", title: "Reading John: A Literary Commentary", authors: ["Talbert, Charles H."], year: 1992, publisher: "Crossroad", place: "New York", edition: "2" },
  { kind: "book", title: "Apple", authors: ["Talbert, Charles H."], year: 2001, publisher: "Q" },
  { kind: "book", title: "Trajectories", authors: ["Robinson, James M.", "Koester, Helmut"], year: 1971, publisher: "Fortress" },
  { kind: "book", title: "Solo", authors: ["Robinson, James M."], year: 1999, publisher: "Fortress" },
  { kind: "book", title: "Five", authors: ["A", "B", "C", "D", "E"].map(x => `Zed${x}, ${x}.`), year: 1985, publisher: "P" },
  { kind: "article", title: "John Chrysostom on the Gaze", authors: ["Leyerle, Blake"], containerTitle: "JECS", volume: "1", issue: "2", pages: "159-174", year: 1993 },
  { kind: "article", title: "Who Is This?", authors: ["Truehart, Charles"], containerTitle: "JBL", volume: "12", pages: "101-109", doi: "10.1000/x1", year: 1996 },
  { kind: "web", title: "Undated Page", authors: [], siteName: "Library", url: "https://example.org/u", accessed: "2026-03-01" },
  { kind: "book", title: "Old Book", authors: ["Keil, Carl"], publisher: "Clark", place: "Edinburgh", year: 1866 },
]).records;
const copiedSbl = bibliographyHtml(sbl, "sbl");
assert.equal(copiedSbl.match(/<p style="[^"]+">/gu)?.length, sbl.length); assert.match(copiedSbl, /<em>/u); assert(!/class=|<h1>/u.test(copiedSbl), "only the entries, styled for other programs");
assert.match(noteHtml(formatSources(sbl, "sbl")[0])!, /<em>/u); assert.equal(noteHtml(formatSources(sbl, "numeric")[0]), null); assert.equal(bibliographyHtml([], "sbl"), "");
const printedSbl = bibliographySection(sbl, "sbl")!.blocks.slice(1).map(row => row.html);
assert.deepEqual(printedSbl, [
  "Keil, Carl. <em>Old Book</em>. Edinburgh: Clark, 1866.",
  "Leyerle, Blake. “John Chrysostom on the Gaze.” <em>JECS</em> 1.2 (1993): 159–74.",
  "Robinson, James M. <em>Solo</em>. Fortress, 1999.",
  "Robinson, James M., and Helmut Koester. <em>Trajectories</em>. Fortress, 1971.",
  "Talbert, Charles H. <em>Apple</em>. Q, 2001.",
  "———. <em>Reading John: A Literary Commentary</em>. 2nd ed. Crossroad, 1992.",
  "Truehart, Charles. “Who Is This?” <em>JBL</em> 12 (1996): 101–9. https://doi.org/10.1000/x1.",
  "“Undated Page.” <em>Library</em>, n.d. https://example.org/u.",
  "ZedA, A., B. ZedB, C. ZedC, D. ZedD, and E. ZedE. <em>Five</em>. P, 1985.",
].map(row => `<p class="source">${row}</p>`));
const sblNote = (title: string) => runsText(sblCitation(sbl.find(row => row.title === title)!).note);
assert.equal(sblNote("Reading John: A Literary Commentary"), "Charles H. Talbert, Reading John: A Literary Commentary, 2nd ed. (Crossroad, 1992).");
assert.equal(sblNote("Trajectories"), "James M. Robinson and Helmut Koester, Trajectories (Fortress, 1971).");
assert.equal(sblNote("Five"), "A. ZedA et al., Five (P, 1985).");
assert.equal(sblNote("Who Is This?"), "Charles Truehart, “Who Is This?,” JBL 12 (1996): 101–9, https://doi.org/10.1000/x1.");
assert.deepEqual(["159-174", "1298-1305", "100-104", "71–2", "1113-15", "xii-xv", "12, 41-44", "174-159"].map(shortPages), ["159–74", "1298–1305", "100–104", "71–2", "1113–15", "xii-xv", "12, 41–44", "174–159"]);
// What is missing is left out, without stray punctuation, and the names keep their own direction.
assert.equal(runsText(sblCitation(normalizeCitations([{ kind: "article", title: "Bare", authors: [], containerTitle: "JBL" }]).records[0]).entry), "“Bare.” JBL (n.d.).");
const hebrew = bibliographySection(shelf, "sbl")!.blocks.find(row => row.html.includes("עיונים"))!.html;
assert.equal(hebrew, '<p class="source"><bdi lang="he" dir="rtl">כהן, דוד</bdi>. “<bdi lang="he" dir="rtl">עיונים</bdi>.” <bdi lang="he" dir="rtl">תרביץ</bdi> (1950).</p>', "upright, and each name in one piece");
// Notes written in SBL style count as citations, beside ones written before the style was changed.
for (const source of [...sbl, ...shelf]) {
  const note = runsText(sblCitation(source).note).replace(/&/gu, "&amp;");
  assert.deepEqual(citedSources(page("<p>A thought.</p>", [`<p>See ${note}</p>`]), [...sbl, ...shelf]).map(row => row.title), [source.title], `${source.title} in an SBL note`);
}
// Editors, translators, series and essays in books, as the same library prints them.
const edited = normalizeCitations([
  { kind: "chapter", title: "Jesus and the Law", authors: ["Attridge, Harold W."], containerTitle: "Hebrews in Context", editors: ["Gelardini, Gabriella", "Attridge, Harold W."], pages: "95-110", year: 2016, publisher: "Brill", series: "AJEC 91" },
  { kind: "book", title: "Hebrew Bible and Its Interpreters", authors: [], editors: ["Propp, William H."], year: 1990, publisher: "Eisenbrauns", series: "BJSUCSD 1" },
  { kind: "book", title: "Later", authors: ["Propp, William H."], year: 1995, publisher: "Eisenbrauns" },
  { kind: "book", title: "Two Editors", authors: [], editors: ["Tigay, Jeffrey H.", "Aa, B"], year: 1985, publisher: "Penn" },
  { kind: "book", title: "Both", authors: ["Blass, Friedrich"], editors: ["Ed, One"], translators: ["Funk, Robert W.", "Zz, Q"], year: 1961, publisher: "U", series: "AB 3", edition: "2" },
  { kind: "book", title: "Trans Only", authors: [], translators: ["Tr, T"], year: 2000, publisher: "U" },
]);
assert.deepEqual([edited.issues, edited.incomplete], [[], []], "an editor or translator stands in for a book's author");
assert.deepEqual(bibliographySection(edited.records, "sbl")!.blocks.slice(1).map(row => row.html), [
  "Attridge, Harold W. “Jesus and the Law.” Pages 95–110 in <em>Hebrews in Context</em>. Edited by Gabriella Gelardini and Harold W. Attridge. AJEC 91. Brill, 2016.",
  "Blass, Friedrich. <em>Both</em>. Edited by One Ed. Translated by Robert W. Funk and Q Zz. 2nd ed. AB 3. U, 1961.",
  "Propp, William H., ed. <em>Hebrew Bible and Its Interpreters</em>. BJSUCSD 1. Eisenbrauns, 1990.",
  "———. <em>Later</em>. Eisenbrauns, 1995.",
  "Tigay, Jeffrey H., and B Aa, eds. <em>Two Editors</em>. Penn, 1985.",
  "Tr, T, trans. <em>Trans Only</em>. U, 2000.",
].map(row => `<p class="source">${row}</p>`));
const editedNote = (title: string) => runsText(sblCitation(edited.records.find(row => row.title === title)!).note);
assert.equal(editedNote("Jesus and the Law"), "Harold W. Attridge, “Jesus and the Law,” in Hebrews in Context, ed. Gabriella Gelardini and Harold W. Attridge, AJEC 91 (Brill, 2016), 95–110.");
assert.equal(editedNote("Two Editors"), "Jeffrey H. Tigay and B Aa, eds., Two Editors (Penn, 1985).");
assert.equal(editedNote("Both"), "Friedrich Blass, Both, ed. One Ed, trans. Robert W. Funk and Q Zz, 2nd ed., AB 3 (U, 1961).");
const datedEdited = (title: string) => formatSources(edited.records, "author-date").find(row => row.source.title === title)!;
assert.equal(datedEdited("Two Editors").reference, "Tigay, J. H., & Aa, B. (Eds.) (1985). Two Editors. Penn.");
assert.equal(datedEdited("Two Editors").inText, "(Tigay & Aa 1985)");
assert.equal(datedEdited("Jesus and the Law").reference, "Attridge, H. W. (2016). Jesus and the Law. In Gabriella Gelardini and Harold W. Attridge (Eds.), Hebrews in Context (pp. 95-110). AJEC 91. Brill.");
for (const row of edited.records) for (const text of [runsText(sblCitation(row).note), datedEdited(row.title).inText, datedEdited(row.title).reference])
  assert(citedSources(page(`<p>A thought. ${text.replace(/&/gu, "&amp;")}</p>`), edited.records).some(found => found.id === row.id), `${row.title} is found again`);
assert.equal(normalizeCitations([{ kind: "article", title: "T", authors: [], editors: ["A"] }]).issues[0].code, "field-not-for-kind");
assert.equal(normalizeCitations([{ kind: "article", title: "T", authors: [], editors: [] }]).issues.length, 0);
const sblOptions = parseExportOptions({ ...options, bibliography: "sbl" }, books);
assert(typeof sblOptions !== "string" && sblOptions.bibliography === "sbl");
const block = (html: string) => ({ html, notes: [] as string[] });
assert.deepEqual(cited([{ ...chapter, facing: { rows: [{ left: block("<p>(Buber 1923)</p>") }, { right: block("<p>(Buber 1932)</p>") }] } }]), ["Ich und Du", "Later work"], "facing pages");
assert.deepEqual(cited([{ ...chapter, studyFacing: { opener: { left: block("<p>(Ἰωάννης 1900)</p>") }, rows: [{ left: block("<p></p>"), right: block("<p></p>"), commentary: [block("<p>(Buber 1923)</p>")] }] } }]), ["Ich und Du", "Λόγος"], "study pages");
assert.deepEqual(citedSources(page("<p>(Buber 1923)</p>"), normalizeCitations([{ kind: "book", title: "One", authors: ["Buber, Martin"], year: 1923 }, { kind: "book", title: "Two", authors: ["Buber, Martin"], year: 1923 }]).records).length, 2, "works that read the same are both kept");
const only = { ...options, bibliography: "author-date" as const, citedSourcesOnly: true }, citing = page(`<p>${inText("Ich und Du").inText}</p>`);
const listed = withBookApparatus(citing, only, shelf).at(-1)!;
assert.equal(listed.title, "Bibliography"); assert.equal(listed.blocks.length, 2); assert(listed.blocks[1].html.includes("Ich und Du"));
assert.equal(withBookApparatus(citing, { ...only, citedSourcesOnly: undefined }, shelf).at(-1)!.blocks.length, 7, "every source unless asked");
assert.deepEqual(withBookApparatus([chapter], only, shelf).map(part => part.title), ["Genesis"], "no empty bibliography");
assert.equal(bibliographyNotice(citing, only, shelf), "The bibliography leaves out 5 saved sources that aren’t cited in this export.");
assert.equal(bibliographyNotice(citing, only, shelf.slice(0, 2)), "The bibliography leaves out 1 saved source that isn’t cited in this export.");
assert.equal(bibliographyNotice([chapter], only, shelf), "No saved source is cited in this export, so there is no bibliography.");
assert.equal(bibliographyNotice(citing, only, []), "This project has no saved sources, so there is no bibliography.");
assert.equal(bibliographyNotice(citing, { bibliography: "numeric" }, shelf), null); assert.equal(bibliographyNotice(citing, { citedSourcesOnly: true }, shelf), null);
const choice = parseExportOptions(only, books), stray = parseExportOptions({ ...options, citedSourcesOnly: true }, books);
assert(typeof choice !== "string" && choice.citedSourcesOnly === true); assert(typeof stray !== "string" && !("citedSourcesOnly" in stray), "nothing without a bibliography");
assert.equal(typeof parseExportOptions({ ...only, citedSourcesOnly: "yes" }, books), "string");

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
// Only the words differ: nothing is said about formatting. New bold beside new words is still mentioned.
assert.equal(revisionChanges(older, { ...older, body: "Dark", document: text("Dark") }).formatting, false);
assert.equal(revisionChanges(older, { ...older, body: "Dark", document: text("Dark", "bold") }).formatting, true);
// Outline sections can name the chapter they cover. Older sections are unchanged, and a broken link is refused.
const planned = { id: "a", parentId: null, sortOrder: 0, title: "Part one" };
assert.deepEqual(normalizeDocument("outline", [planned]).body, [planned]);
assert.deepEqual(normalizeDocument("outline", [{ ...planned, book: "genesis", chapter: 1, extra: 1 }]).body, [{ ...planned, book: "genesis", chapter: 1 }]);
for (const bad of [{ book: "genesis" }, { chapter: 1 }, { book: "../x", chapter: 1 }, { book: "genesis", chapter: 0 }, { book: "genesis", chapter: 1.5 }, { book: "genesis", chapter: "1" }]) assert(normalizeDocument("outline", [{ ...planned, ...bad }]).problem, JSON.stringify(bad));
console.log("Project tools: documents, templates, bibliography, term checks and review rules passed.");

// Suggested edits to articles (#154): only the paragraphs that differ, footnotes by number, and formatting never missed.
const intro = (...content: unknown[]) => ({ type: "doc", content });
const para = (value: string, ...more: unknown[]) => ({ type: "paragraph", content: [{ type: "text", text: value }, ...more] });
const noted = (body: string) => ({ type: "footnoteReference", attrs: { number: 1, body } });
const asked = (current: unknown, proposed: unknown, more = {}) => parseArticleSuggestions({ seen: "s", canSuggest: false, current, waiting: [{ note: 5, author: "a", outdated: false, canDecide: true, content: proposed, ...more }] });
const art = (title: string, body: string, document: unknown) => ({ title, body, document });
{
  const now = art("Light", "One\nTwo בְּרֵאשִׁית\nThree", intro(para("One"), para("Two בְּרֵאשִׁית"), para("Three")));
  const read = asked(now, art("Light", "One\nTwo changed\nThree\nFour", intro(para("One"), para("Two changed", noted("New note")), para("Three"), para("Four"))))!;
  assert.deepEqual(read.waiting[0].changes, [{ label: "Text", before: "Two בְּרֵאשִׁית", after: "Two changed" }, { label: "Text", before: "", after: "Four" }, { label: "Footnote 1", before: "", after: "New note" }]);
  assert.equal(read.waiting[0].formatting, false);
  const heading = asked(now, art("Light", now.body, intro({ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "One" }] }, para("Two בְּרֵאשִׁית"), para("Three"))))!.waiting[0];
  assert.deepEqual(heading.changes, []);assert.equal(heading.formatting, true);
  // An older article without a stored document opens with its own words and is compared fairly.
  const plain = asked({ title: null, body: "Some **bold** words", document: null }, art("Named", "Some bold words", intro({ type: "paragraph", content: [{ type: "text", text: "Some " }, { type: "text", text: "bold", marks: [{ type: "bold" }] }, { type: "text", text: " words" }] })))!;
  assert.deepEqual(plain.waiting[0].changes, [{ label: "Title", before: "", after: "Named" }]);assert.equal(plain.waiting[0].formatting, false);
  const long = "x".repeat(9000), big = (last: string) => intro(...Array.from({ length: 40 }, (_, i) => para(`P${i}`, { type: "footnoteReference", attrs: { number: 1, body: i === 39 ? last : long } })));
  const bigBody = Array.from({ length: 40 }, (_, i) => `P${i}`).join("\n");
  assert.deepEqual(asked(art("T", bigBody, big("a")), art("T", bigBody, big("b")))!.waiting[0].changes, [{ label: "Footnote 40", before: "a", after: "b" }]);
  for (const bad of [null, {}, { seen: 1 }]) assert.equal(parseArticleSuggestions(bad), null);
  assert.equal(asked(now, now, { note: 0 }), null);assert.equal(asked(now, { title: "x", body: "x", document: { type: "script" } }), null);
  assert.deepEqual(changedPassages("a\nb", "a\nb"), []);
  const many = Array.from({ length: 4000 }, (_, i) => `l${i}`).join("\n");
  assert.equal(changedPassages(many, many.replaceAll("l", "m")).length, 1);
}

// Suggested edits to translations (#154): compared with the verse as shown, and outdated as soon as anything it started from moved.
{
  const row = { id: 3, verse: 9, author: "a", reason: null, base: { edition: "standard", body: null, notes: [] }, body: "New words{{fn:1}}", notes: [{ sort_order: 1, body: "Why" }] };
  const [read] = parseTranslationSuggestions([row])!;
  assert.deepEqual(translationChanges(read, { edition: "standard", body: null, notes: [] }, "Old words"), { outdated: false, changes: [{ label: "Text", before: "Old words", after: "New words[1]" }, { label: "Footnote 1", before: "", after: "Why" }] });
  for (const now of [{ edition: "asv-1901", body: null, notes: [] }, { edition: "standard", body: "Edited", notes: [] }, { edition: "standard", body: null, notes: [{ sort_order: 1, body: "x" }] }]) assert.equal(translationChanges(read, now, "Old words").outdated, true);
  const notes = [{ sort_order: 2, body: "b" }, { sort_order: 1, body: "a" }];
  assert.equal(translationChanges({ ...read, base: { edition: "standard", body: "x", notes } }, { edition: "standard", body: "x", notes: [...notes].reverse() }, "x").outdated, false);
  for (const bad of [null, {}, [{ ...row, id: 0 }], [{ ...row, base: { edition: "standard", notes: [] } }], [{ ...row, notes: null }]]) assert.equal(parseTranslationSuggestions(bad), null);
}
