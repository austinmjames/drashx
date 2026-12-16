import assert from "node:assert/strict";
import { normalizeStudioDocument, studioEditorDocument, studioFootnotes } from "../lib/studio-document";

const json = JSON.stringify({ type: "doc", content: [
  { type: "paragraph", content: [
    { type: "text", text: "An edited verse", marks: [{ type: "bold" }, { type: "underline" }] },
    { type: "footnoteReference", attrs: { number: 4 } },
  ] },
  { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Point" }] }] }] },
] });
const normalized = normalizeStudioDocument(json);
assert(normalized);
assert.equal(normalized.body, "An edited verse{{fn:4}}\n- Point");
assert.deepEqual(studioEditorDocument(normalized.document), JSON.parse(json));
assert.equal(normalizeStudioDocument('{"type":"doc","content":[{"type":"html","html":"no"}]}'), null);
assert.equal(normalizeStudioDocument('{"type":"doc","content":[{"type":"paragraph","content":[{"type":"footnoteReference","attrs":{"number":1}}]}]}'), null);
assert.deepEqual(studioFootnotes(JSON.stringify([{ sort_order: 4, body: " A footnote " }])), [{ sort_order: 4, body: "A footnote" }]);
assert.equal(studioFootnotes(JSON.stringify([{ sort_order: 1, body: "a" }, { sort_order: 1, body: "b" }])), null);
console.log("Studio rich text and footnote round-trip passed.");

const citation = { type: "doc", content: [{ type: "paragraph", content: [
  { type: "text", text: "See " },
  { type: "articleReference", attrs: { articleId: 81, label: "Creation overview" } },
] }] };
assert.equal(normalizeStudioDocument(JSON.stringify(citation))?.body, "See Creation overview");
assert.deepEqual(studioEditorDocument(normalizeStudioDocument(JSON.stringify(citation))!.document), citation);
assert.equal(normalizeStudioDocument(JSON.stringify({ type: "doc", content: [{ type: "paragraph", content: [
  { type: "articleReference", attrs: { articleId: -1, label: "Invalid reference" } },
] }] })), null);
console.log("Article references retain their labels and stable IDs.");
