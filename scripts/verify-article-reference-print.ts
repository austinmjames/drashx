import assert from "node:assert/strict";
import { projectArticleReferenceHref } from "../lib/article-reference";
import { normalizeIntroDocument } from "../lib/chapter-intro-document";
import { normalizeStudioDocument } from "../lib/studio-document";
import { defaultsForExport } from "../lib/project-export-options";
import { sectionsForPrint } from "../lib/project-export-content";

const doc = normalizeStudioDocument(JSON.stringify({ type: "doc", content: [{ type: "paragraph", content: [
  { type: "articleReference", attrs: { articleId: 88, label: "Creation <overview>" } },
] }] }));
assert.ok(doc);
assert.equal(projectArticleReferenceHref("example project", 88), "/projects/example%20project/articles/88");
const options = { ...defaultsForExport("Reader"), commentary: true, verseLayout: "stacked" as const };
const sections = sectionsForPrint({ title: "Reader", notices: [], matter: [], chapters: [{
  book: { id: 1, title: "Genesis", osis: "Gen", chapterCount: 50, sort: 1, work: 1, language: "he" },
  number: 1, verses: [{
    label: "1", original: "", translation: "In the beginning", footnotes: [],
    notes: [{ id: 1, kind: "lemma", title: null, lemma: null, body: doc.body, body_doc: doc.document, commentary_footnotes: [] }],
  }],
}] }, options);
const rendered = sections.flatMap(section => section.blocks.map(block => block.html)).join("");
assert.match(rendered, /Creation &lt;overview&gt;/);
assert.doesNotMatch(rendered, /\/projects\/|<overview>/);

// #285: an article's own references and footnotes print the same way, numbered in order.
const article = normalizeIntroDocument(JSON.stringify({ type: "doc", content: [{ type: "paragraph", content: [
  { type: "text", text: "See " }, { type: "articleReference", attrs: { articleId: 88, label: "Creation <overview>" } },
  { type: "footnoteReference", attrs: { body: "First note" } }, { type: "text", text: " and more" }, { type: "footnoteReference", attrs: { body: "Second note" } },
] }] }))!;
const blocks = sectionsForPrint({ title: "Reader", notices: [], matter: [], projectIntros: [{ key: "article:90", title: "Citing", body: article.body, body_doc: article.document }], chapters: [] }, options)
  .flatMap(section => section.blocks);
const cited = blocks.find(block => block.html.includes("See "));
assert.ok(cited);
assert.match(cited.html, /See Creation &lt;overview&gt;<sup data-note="0"><\/sup> and more<sup data-note="1"><\/sup>/);
assert.deepEqual(cited.notes, ["First note", "Second note"]);
assert.doesNotMatch(blocks.map(block => block.html).join(""), /\/projects\//);
console.log("Article reference prints as escaped citation text, without a private link.");
