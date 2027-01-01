// #806: the Free PDF limit is invisible unless switched on, and its words, credit and counting are right.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Module from "node:module";
import { sameOrigin } from "../lib/same-origin";
import { defaultsForExport } from "../lib/project-export-options";
import { sectionsForPrint } from "../lib/project-export-content";
import { sectionTranslationPrint } from "../lib/section-translation-print";
import type { ExportData } from "../lib/project-export-data";
import { decodePdfAllowance, decodePdfClaim, freePdfOptions, pdfAllowanceHeader, pdfAllowanceText, readPdfAllowance, withFreePdfCredit } from "../lib/pdf-export-limit";

for (const value of [null, {}, { limited: false }, { limited: true }, { limited: true, limit: 0, used: 0, resets_on: "2027-02-01" }, { limited: true, limit: 2, used: -1, resets_on: "2027-02-01" }]) {
  assert.equal(decodePdfAllowance(value), null);
  assert.deepEqual(decodePdfClaim(value), { allowed: true, busy: false, attempt: null, allowance: null }, "an unreadable answer never blocks an export");
}
const row = (used: number, allowed?: boolean) => ({ limited: true, limit: 2, used, resets_on: "2027-02-01", ...(allowed === undefined ? {} : { allowed }) });
assert.equal(pdfAllowanceText(decodePdfAllowance(row(0))!), "2 of 2 PDF exports left this month.");
assert.equal(pdfAllowanceText(decodePdfAllowance(row(3))!), "You have used this month’s 2 PDF exports. They reset on February 1.");
assert.equal(decodePdfClaim(row(2, false)).allowed, false);
assert.deepEqual(readPdfAllowance(JSON.stringify(decodePdfAllowance(row(1)))), decodePdfAllowance(row(1)));
assert.equal(readPdfAllowance("{"), null); assert.equal(readPdfAllowance(null), null);

const book = { id: 1, title: "Genesis", osis: "Gen", chapterCount: 50, sort: 1, work: 1, language: "hbo" };
const data: ExportData = { title: "Synthetic", matter: [], notices: [], chapters: [{ book, number: 1, verses: [{ sourceId: 1, label: "1", original: "בְּרֵאשִׁית", translation: "In the beginning", footnotes: [], notes: [] }] }] };
const own = { ...defaultsForExport("Synthetic", [1]), trim: 0, drashxColophon: true }, free = freePdfOptions(own);
assert.equal(free.trim, 3); assert.equal(own.trim, 0, "the saved choice is untouched");
const credits = (sections: { blocks: { html: string }[] }[]) => sections.map(section => section.blocks.filter(block => block.html.includes("Created with DrashX")).length);
const printed = withFreePdfCredit(sectionsForPrint(data, free)), copyright = printed.findIndex(section => section.title === "Copyright");
assert(copyright > 0); assert.deepEqual(credits(printed), printed.map((_, index) => index === copyright ? 1 : 0), "one credit, on the copyright page only");
assert(!JSON.stringify(printed).includes("Typeset with"), "never two DrashX credits");
const bare = sectionsForPrint(data, { ...free, original: false, translation: false }), marked = withFreePdfCredit(bare);
assert.equal(marked.length, bare.length); assert.equal(credits(marked).reduce((a, b) => a + b), 1); assert.equal(credits(marked)[bare.findIndex(s => s.folio !== "none") < 0 ? bare.length - 1 : bare.findIndex(s => s.folio !== "none") - 1], 1);
// Every mix of opening pages, in any order, with articles at either end: one credit, on the copyright page or else the title page.
const page = (id: number, kind: string, section = "front") => ({ id, kind, section, title: `My ${kind} ${id}`, sort_order: id, start_on_recto: true, content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Words" }] }] }, project_page_footnotes: [] });
const article = (at_end: boolean) => ({ id: at_end ? 2 : 1, title: at_end ? "Afterword" : "Opening", content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Words" }] }] }, at_end, body: "Words", footnotes: [] });
const kinds = ["title", "copyright", "dedication", "appendix"];
for (let mask = 0; mask < 32; mask++) for (const flip of [false, true]) for (const plain of [false, true]) {
  const chosen = kinds.filter((_, i) => mask >> i & 1).map((kind, i) => page(i + 1, kind)), matter = [...(flip ? chosen.reverse() : chosen), page(9, "custom", "back")];
  const sections = sectionsForPrint({ ...data, matter, projectIntros: mask & 16 ? [article(false), article(true)] : [] } as unknown as ExportData, { ...free, original: !plain, translation: !plain, fields: { ...free.fields, year: "", copyrightHolder: "", rights: "", isbn: "" } });
  const wanted = mask & 2 ? "My copyright" : !plain ? "Copyright" : mask & 1 ? "My title" : "Synthetic";
  const result = withFreePdfCredit(sections), hit = result.filter((_, i) => credits(result)[i]);
  assert.equal(result.length, sections.length, "no page is added"); assert.equal(hit.length, 1); assert(hit[0].title.startsWith(wanted), `${hit[0].title} for ${mask} ${plain}`);
}
assert.deepEqual(withFreePdfCredit([{ title: "Genesis 1", folio: "arabic", startOnRecto: true, blocks: [] }])[0].blocks, [], "a page of the book never takes the credit");
const work = sectionTranslationPrint({ title: "Work", license: "public-domain", attribution: "A", sourceUrl: "https://example.org", items: [] }, free);
assert.deepEqual(credits(withFreePdfCredit(work)), [1, 0], "a section-based work carries it on its title page");

type Loader = { _load: (request: string, ...rest: unknown[]) => unknown };
const loader = Module as unknown as Loader, load = loader._load;
loader._load = function (request, ...rest) { return request === "server-only" ? {} : load.call(this, request, ...rest); };
async function main() {
  const { countedPdfExport, loadPdfAllowance, PdfBuildsBusy, PdfLimitReached } = await import("../lib/pdf-export-limit-server");
  const attempt = "80600000-0000-4000-8000-000000000001", ok = (step: string) => ({ ...row(1, step !== "release"), ...(step === "start" ? { attempt } : {}) });
  let steps: [string, string, string | null][] = [], answer: (step: string) => unknown = ok, broken = false;
  const db = { rpc: async (name: string, args: Record<string, string>) => { if (name === "claim_pdf_export") steps.push([args.p_step, args.p_digest, args.p_attempt]); return broken ? { data: null, error: {} } : { data: answer(args.p_step), error: null }; } } as never;
  const file = () => new Response("pdf", { headers: { "Content-Type": "application/pdf" } });
  const run = (build: () => Promise<Response>, sections = printed) => { steps = []; return countedPdfExport(db, 9, sections, free, build); };
  const names = () => steps.map(([step]) => step);

  const sent = await run(async () => file());
  assert.deepEqual(names(), ["start", "finish"]); assert.deepEqual(steps.map(step => step[2]), [null, attempt], "only this build's own place is used"); assert.equal(readPdfAllowance(sent.headers.get(pdfAllowanceHeader))?.used, 1);
  const first = steps[0][1]; await run(async () => file()); assert.equal(steps[0][1], first, "the same book has the same fingerprint");
  await run(async () => file(), bare); assert.notEqual(steps[0][1], first);
  assert.equal((await run(async () => Response.json({ error: "x" }, { status: 413 }))).status, 413); assert.deepEqual(names(), ["start", "release"]);
  assert.equal((await run(async () => Response.json({ pageCount: 3 }))).status, 200); assert.deepEqual(names(), ["start", "release"], "an answer without a file is not an export");
  await assert.rejects(run(async () => { throw new Error("busy"); }), /busy/); assert.deepEqual(names(), ["start", "release"]);
  answer = () => ({ ...row(1, false), busy: true }); await assert.rejects(run(async () => file()), PdfBuildsBusy);
  answer = () => row(2, false); let built = false;
  await assert.rejects(run(async () => { built = true; return file(); }), PdfLimitReached); assert.equal(built, false, "nothing is built past the limit"); assert.deepEqual(names(), ["start"]);
  answer = step => ({ ...row(2, step === "start"), ...(step === "start" ? { attempt } : {}) }); await assert.rejects(run(async () => file()), PdfLimitReached);
  // A whole work is counted only for a request made on this site, and reading one never is.
  const route = readFileSync("app/projects/[slug]/sections/export/route.ts", "utf8");
  assert.match(route, /function GET[^\n]*,false\);\}/); assert.match(route, /function POST[^\n]*\n if\(!sameOrigin\(request\)\)return fail/); assert.match(route, /if\(counted&&!mayCount\)return/);
  const asks = (headers: Record<string, string>) => sameOrigin(new Request("https://www.drashx.com/x", { method: "POST", headers: { host: "www.drashx.com", ...headers } }));
  assert(asks({ "sec-fetch-site": "same-origin", origin: "https://www.drashx.com" }));
  for (const no of [{ "sec-fetch-site": "cross-site" }, { "sec-fetch-site": "same-site" }, { origin: "https://evil.example" }, { origin: "null" }]) assert.equal(asks(no as unknown as Record<string, string>), false);
  broken = true; assert.equal((await run(async () => file())).ok, true); assert.equal(await loadPdfAllowance(db, 9), null);
  console.log("Free PDF limit: off when absent, month wording, one credit, unchanged saved choices, count only finished files PASS");
}
void main();
