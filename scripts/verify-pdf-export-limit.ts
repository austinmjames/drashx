// #806: the Free PDF limit is invisible unless switched on, and its words, credit and counting are right.
import assert from "node:assert/strict";
import Module from "node:module";
import { defaultsForExport } from "../lib/project-export-options";
import { sectionsForPrint } from "../lib/project-export-content";
import type { ExportData } from "../lib/project-export-data";
import { decodePdfAllowance, decodePdfClaim, freePdfOptions, pdfAllowanceHeader, pdfAllowanceText, readPdfAllowance, withFreePdfCredit } from "../lib/pdf-export-limit";

for (const value of [null, {}, { limited: false }, { limited: true }, { limited: true, limit: 0, used: 0, resets_on: "2027-02-01" }, { limited: true, limit: 2, used: -1, resets_on: "2027-02-01" }]) {
  assert.equal(decodePdfAllowance(value), null);
  assert.deepEqual(decodePdfClaim(value), { allowed: true, allowance: null }, "an unreadable answer never blocks an export");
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
assert.equal(withFreePdfCredit([{ title: "Genesis 1", folio: "arabic", startOnRecto: true, blocks: [] }]).at(-1)?.title, "Credits");

type Loader = { _load: (request: string, ...rest: unknown[]) => unknown };
const loader = Module as unknown as Loader, load = loader._load;
loader._load = function (request, ...rest) { return request === "server-only" ? {} : load.call(this, request, ...rest); };
async function main() {
  const { countedPdfExport, loadPdfAllowance, PdfLimitReached } = await import("../lib/pdf-export-limit-server");
  let steps: [string, string][] = [], answer: (step: string) => unknown = () => row(1, true), broken = false;
  const db = { rpc: async (name: string, args: Record<string, string>) => { if (name === "claim_pdf_export") steps.push([args.p_step, args.p_digest]); return broken ? { data: null, error: {} } : { data: answer(args.p_step), error: null }; } } as never;
  const file = () => new Response("pdf", { headers: { "Content-Type": "application/pdf" } });
  const run = (build: () => Promise<Response>, sections = printed) => { steps = []; return countedPdfExport(db, 9, sections, free, build); };
  const names = () => steps.map(([step]) => step);

  const sent = await run(async () => file());
  assert.deepEqual(names(), ["start", "finish"]); assert.equal(readPdfAllowance(sent.headers.get(pdfAllowanceHeader))?.used, 1);
  const first = steps[0][1]; await run(async () => file()); assert.equal(steps[0][1], first, "the same book has the same fingerprint");
  await run(async () => file(), bare); assert.notEqual(steps[0][1], first);
  assert.equal((await run(async () => Response.json({ error: "x" }, { status: 413 }))).status, 413); assert.deepEqual(names(), ["start", "release"]);
  assert.equal((await run(async () => Response.json({ pageCount: 3 }))).status, 200); assert.deepEqual(names(), ["start", "release"], "an answer without a file is not an export");
  await assert.rejects(run(async () => { throw new Error("busy"); }), /busy/); assert.deepEqual(names(), ["start", "release"]);
  answer = () => row(2, false); let built = false;
  await assert.rejects(run(async () => { built = true; return file(); }), PdfLimitReached); assert.equal(built, false, "nothing is built past the limit"); assert.deepEqual(names(), ["start"]);
  answer = step => row(2, step === "start"); await assert.rejects(run(async () => file()), PdfLimitReached);
  broken = true; assert.equal((await run(async () => file())).ok, true); assert.equal(await loadPdfAllowance(db, 9), null);
  console.log("Free PDF limit: off when absent, month wording, one credit, unchanged saved choices, count only finished files PASS");
}
void main();
