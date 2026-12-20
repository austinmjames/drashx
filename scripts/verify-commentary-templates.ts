import assert from "node:assert/strict";
import { commentaryTemplates, commentaryTemplateBlocks } from "../lib/commentary-templates";
import { normalizeStudioDocument } from "../lib/studio-document";

assert.equal(commentaryTemplateBlocks("not-an-id"),null);
assert.equal(new Set(commentaryTemplates.map(t=>t.id)).size,commentaryTemplates.length);
for(const template of commentaryTemplates) {
  const blocks=commentaryTemplateBlocks(template.id);
  assert.ok(blocks);
  const normalized=normalizeStudioDocument(JSON.stringify({type:"doc",content:[{type:"paragraph",content:[{type:"text",text:"My own words בְּרֵאשִׁית λόγος."}]},...blocks]}));
  assert.ok(normalized);
  assert.match(normalized.body,/My own words בְּרֵאשִׁית λόγος/);
  for(const heading of template.sections) assert.ok(normalized.body.includes(heading));
}
console.log("Built-in commentary templates yield valid, distinct outlines without replacing authored prose.");
