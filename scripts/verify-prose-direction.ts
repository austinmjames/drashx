import assert from "node:assert/strict";
import { nodeDirection, proseDirection, tableDirection } from "../lib/prose-direction";
import { sectionsForPrint } from "../lib/project-export-content";
import { defaultsForExport } from "../lib/project-export-options";

for (const text of ["", "123 …", "Plain English.", "בָּרָא means created", "בְּרֵאשִׁ֖ית בָּרָ֣א can be read as “when God began”", "Ἐν ἀρχῇ ἦν ὁ λόγος", "See שבת 12a", "one אחד"]) assert.equal(proseDirection(text), "ltr", text);
for (const text of ["בראשית ברא אלהים", "בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים (Gen)", "1. שבת קודש", "السلام عليكم", "אחד one"]) assert.equal(proseDirection(text), "rtl", text);
const paragraph = (text: string) => ({ type: "paragraph", content: [{ type: "text", text }] });
assert.equal(nodeDirection({ content: [{ content: [paragraph("אחד")] }, { content: [paragraph("שנים two")] }] }), "rtl");

assert.equal(tableDirection(["אחד", "", "12", "שנים"]), "rtl");
assert.equal(tableDirection(["בראשית ברא אלהים", "In"]), "ltr", "a table in two languages keeps its order");
assert.equal(tableDirection(["", "1"]), "ltr");

// Each paragraph of one article keeps its own side in print.
const book = { id: 1, title: "Genesis", osis: "Gen", chapterCount: 50, sort: 1, work: 1, language: "he" };
const body_doc = { type: "doc", content: [paragraph("בָּרָא means created"), paragraph("בראשית ברא אלהים"), { type: "bulletList", content: [{ type: "listItem", content: [paragraph("אחד")] }] }] };
const html = JSON.stringify(sectionsForPrint({ title: "Direction", matter: [], notices: [], chapters: [{ book, number: 1, chapterIntros: [{ title: "T", body: "", body_doc }], verses: [] }] }, defaultsForExport("Direction", [1])));
assert.equal(html.split('<p dir=\\"rtl\\" class=\\"prose\\">').length - 1, 2);
assert(html.includes('<ul dir=\\"rtl\\">') && html.includes('<p class=\\"prose\\"><bdi'));
console.log("Prose direction verified.");
