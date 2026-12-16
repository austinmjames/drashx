import assert from "node:assert/strict";
import { projectArticleReferenceHref } from "../lib/article-reference";
import { normalizeStudioDocument } from "../lib/studio-document";
import { defaultsForExport } from "../lib/project-export-options";
import { sectionsForPrint } from "../lib/project-export-content";

const doc = normalizeStudioDocument(JSON.stringify({ type: "doc", content: [{ type: "paragraph", content: [
  { type: "articleReference", attrs: { articleId: 88, label: "Creation <overview>" } },
] }] }));
assert.ok(doc);
assert.equal(projectArticleReferenceHref("example project", 88), "/projects/example%20project/articles/88");
const options = { ...defaultsForExport("Reader"), commentary: true };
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
console.log("Article reference prints as escaped citation text, without a private link.");
