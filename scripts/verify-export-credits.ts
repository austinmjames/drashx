import assert from "node:assert/strict";
import { EXPORT_CREDIT_LIMIT, legacyExportCredits, parseExportCredits } from "../lib/export-credits";
import { defaultsForExport, parseExportOptions } from "../lib/project-export-options";
import { sectionsForPrint } from "../lib/project-export-content";
import type { ExportData } from "../lib/project-export-data";

const book = { id: 1, title: "Genesis", osis:"Gen", chapterCount:50, sort:1, work:1, language:"he" };
const defaults = defaultsForExport("A book", [book.id]);
const legacy = {
  ...defaults,
  fields: { ...defaults.fields, author:"Previous Author", translator:"Previous Translator", publisher:"Previous Press", rights:"Rights text" },
};
const data: ExportData = { title:"Project", notices:[], matter:[], chapters:[{ book, number:1, verses:[] }] };
const html = (options: typeof legacy, draft = data) =>
  sectionsForPrint(draft, options).slice(0, 2).flatMap(section => section.blocks.map(block => block.html)).join("\n");
assert.deepEqual(legacyExportCredits(legacy.fields), [
  { name:"Previous Author", role:"author" }, { name:"Previous Translator", role:"translator" }, { name:"Previous Press", role:"publisher" },
]);
const old = parseExportOptions(legacy, [book]);
assert.notEqual(typeof old, "string");
if (typeof old === "string") throw new Error(old);
assert.equal(old.credits, undefined);
assert.match(html(old), /Previous Author.*Translated by Previous Translator.*Previous Press/);
assert.match(html(old), /Rights text/);

const candidate = {
  ...legacy,
  credits: [
    { name:" Editor Ada ", role:"editor", customRole:"discard this" },
    { name:"Lin <", role:"other", customRole:" שָׁלוֹם & Advisor " },
    { name:"Press II", role:"publisher" },
  ],
};
const normalized = parseExportOptions(candidate, [book]);
if (typeof normalized === "string") throw new Error(normalized);
assert.deepEqual(normalized.credits, [
  { name:"Editor Ada", role:"editor" },
  { name:"Lin <", role:"other", customRole:"שָׁלוֹם & Advisor" },
  { name:"Press II", role:"publisher" },
]);
const proof = html(normalized);
assert.match(proof, /Editor: Editor Ada[\s\S]*&amp; Advisor: Lin &lt;[\s\S]*Publisher: Press II/);
assert.doesNotMatch(proof, /Previous|discard this/);
assert.match(proof, /Open Scriptures Hebrew Bible/);
assert.match(proof, /Rights text/);
assert.deepEqual(parseExportOptions(normalized, [book], true), normalized);

const explicitEmpty = parseExportOptions({ ...legacy, credits:[] }, [book], true);
if (typeof explicitEmpty === "string") throw new Error(explicitEmpty);
assert.deepEqual(explicitEmpty.credits, []);
assert.doesNotMatch(html(explicitEmpty), /Previous/);

const custom = { ...data, matter:[{
  id:1, section:"front" as const, title:"Custom Title", kind:"title_page",
  position:0, start_on_recto:true, content:{type:"doc",content:[{type:"paragraph",content:[{type:"text",text:"Original front matter"}]}]}, project_page_footnotes:[],
}] };
assert.match(html(normalized, custom), /Original front matter[\s\S]*Editor: Editor Ada/);
assert.doesNotMatch(html(old, custom), /Previous Author/);
for (const invalid of [null, {}, [{ name:" ", role:"author" }], [{ name:"X", role:"constructor" }],
  [{ name:"X", role:"other", customRole:" " }], [{ name:"a".repeat(251), role:"author" }],
  [{name:"X",role:"other",customRole:"x".repeat(81)}],
  Array.from({length:EXPORT_CREDIT_LIMIT+1},()=>({name:"X",role:"author"})),
]) {
  assert.equal(parseExportCredits(invalid), null);
  assert.equal(typeof parseExportOptions({ ...legacy, credits:invalid }, [book]), "string");
}
console.log("Export credit roles, validation, legacy compatibility, explicit removal, print order, escaping, and source attributions passed.");
