// Import review comes into view after a review and nothing is saved (#583); one role box per export credit (#378).
// Run: CHROMIUM_PATH=<chromium> node scripts/verify-import-credits-browser.mjs
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { bundleHarness } from "./harness/bundle.mjs";

const page = await bundleHarness("scripts/harness/import-credits-entry.tsx"), shots = process.env.DRASHX_SHOTS;
const review = { kind: "commentary", numbering: "hebrew", projectTitle: "Synthetic project", totalRows: 40, ready: 40, needsReview: 0, invalid: 0, errors: [], rows: Array.from({ length: 40 }, (_, i) => ({ line: i + 2, book: "genesis", canonical: `Genesis 1:${i % 31 + 1}`, source: `Genesis 1:${i % 31 + 1}`, body: `Synthetic note ${i + 1}`, title: "", status: "append" })) };
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ["--no-sandbox"] });
const open = async (width, hash, answer, rtl = false, past) => {
  const context = await browser.newContext({ viewport: { width, height: width < 768 ? 500 : 640 }, hasTouch: width < 768, isMobile: width < 768 }), p = await context.newPage(), errors = [];
  p.setDefaultTimeout(8000); p.on("pageerror", error => errors.push(error.message));
  await p.addInitScript(([answer, rtl, past]) => {
    window.asked = []; window.headers = []; window.past = past ?? undefined; window.answer = answer;
    window.fetch = async (url, init) => { window.asked.push(`${init?.method ?? "GET"} ${url}`); window.headers.push(init?.headers ?? {}); return new Response(JSON.stringify(window.answer.body), { status: window.answer.status }); };
    if (rtl) document.addEventListener("DOMContentLoaded", () => { document.documentElement.dir = "rtl"; });
  }, [answer, rtl, past]);
  await p.goto(page + hash);
  return { p, done: async () => { assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "sideways overflow"); assert.deepEqual(errors, []); await context.close(); } };
};
async function importReview(width) {
  const { p, done } = await open(width, "", { status: 500, body: { error: "Synthetic failure." } });
  const file = p.locator("input[type=file]"), submit = p.getByRole("button", { name: "Review file" }), heading = p.getByRole("heading", { name: "Import review" });
  await file.setInputFiles({ name: "notes.csv", mimeType: "text/csv", buffer: Buffer.from("synthetic") });
  // A failed review keeps the file, shows the message and does not move to a preview.
  await submit.click(); await p.getByText("Synthetic failure.").waitFor();
  assert.equal(await heading.count(), 0); assert.equal(await file.evaluate(node => node.files[0].name), "notes.csv");
  await p.evaluate(body => { window.answer = { status: 200, body }; }, { review });
  await submit.scrollIntoViewIfNeeded(); await submit.click(); await heading.waitFor();
  await p.waitForFunction(() => document.activeElement?.id === "import-review-title");
  const [title, header] = await Promise.all([heading.boundingBox(), p.locator("[data-header]").boundingBox()]);
  assert(title.y >= header.y + header.height && title.y + title.height < p.viewportSize().height / 2, `the review heading is not at the top of the view: ${JSON.stringify(title)}`);
  assert(await p.getByText("Preview only. No writing has been changed.").isVisible());
  assert.equal(await file.evaluate(node => node.files[0].name), "notes.csv", "the chosen file was lost");
  assert.deepEqual((await p.evaluate(() => window.asked)).map(item => item.replace(/\?.*/u, "")), Array(2).fill("POST /projects/synthetic/import/preview"), "a review must never save");
  if (shots) await p.screenshot({ path: `${shots}/import-${width}.png` });
  // Paging the same review leaves the reader where they are.
  const next = p.getByRole("button", { name: /next/i }).last(); await next.scrollIntoViewIfNeeded(); await next.click();
  assert.notEqual(await p.evaluate(() => document.activeElement?.id), "import-review-title", "paging moved focus back to the heading");
  await done();
}
// Replacing your own edits is always a choice, and the server is told exactly which lines (#444).
async function replacing(width, rtl) {
  const mine = { status: "translation_conflict", replacementAvailable: true, previousText: "In the beginning God made the sky", body: "In the beginning God made the heavens" };
  const rows = [{ ...mine, line: 2 }, { ...mine, line: 3 }, { status: "protected_translation", replacementAvailable: false, line: 4, body: "Someone else wrote this verse" }, { status: "create_translation", replacementAvailable: false, line: 5, body: "A new verse" }, { ...mine, line: 9 }]
    .map(row => ({ book: "Gen", source: `Gen 1:${row.line}`, canonical: `Gen 1:${row.line}`, title: "", kind: "translation", ...row }));
  const answer = { ...review, kind: "translation", totalRows: 5, ready: 1, needsReview: 4, rows, commitAvailable: true, applyDigest: "a".repeat(64) };
  const older = { batchId: "older", count: 12, undone: false, undoAvailable: true, kind: "commentary", createdAt: "2026-12-01T10:00:00Z" };
  const { p, done } = await open(width, "#import", { status: 200, body: { review: answer } }, rtl, [older, { ...older, batchId: "gone", undone: true }]);
  const past = p.getByRole("region", { name: "Past imports" }); assert.match(await past.innerText(), /Commentary · 12 rows\s+Dec 1, 2026\s+Undo import[^]+Undone/u);
  await p.getByRole("button", { name: "Translation", exact: true }).click();
  await p.locator("input[type=file]").setInputFiles({ name: "words.csv", mimeType: "text/csv", buffer: Buffer.from("synthetic") });
  await p.getByRole("button", { name: "Review file" }).click(); await p.getByRole("heading", { name: "Import review" }).waitFor();
  const boxes = p.getByRole("checkbox", { name: /Replace my edit/ }); assert.equal(await boxes.count(), 3, "only your own edits can be replaced");
  assert.deepEqual(await boxes.evaluateAll(nodes => nodes.map(node => node.checked)), [false, false, false]);
  assert.deepEqual([await p.locator("del").first().innerText(), await p.locator("ins").first().innerText()].map(text => text.replace(/\[.+\]\s/u, "").trim()), ["sky", "heavens"]);
  await p.getByRole("button", { name: "Import 1 row", exact: true }).waitFor();
  await p.getByRole("button", { name: "Replace all 3 of my edits" }).click(); await p.getByRole("button", { name: "Import 4 rows", exact: true }).waitFor();
  await boxes.nth(2).focus(); await p.keyboard.press("Space"); assert.equal(await boxes.nth(2).isChecked(), false);
  if (shots) await p.screenshot({ path: `${shots}/replace-${width}.png`, fullPage: true });
  await p.getByRole("button", { name: "Import 3 rows", exact: true }).click(); await p.getByText("2 will replace your own edits.", { exact: false }).waitFor();
  // Changing the choice takes back the confirmation and starts a new request.
  await boxes.nth(1).click(); assert.equal(await p.getByRole("button", { name: "Confirm import" }).count(), 0); await boxes.nth(1).click();
  await p.evaluate(body => { window.answer = { status: 200, body }; }, { receipt: { ...older, batchId: "new", count: 3, replaced: 2, kind: "translation" } });
  await p.getByRole("button", { name: "Import 3 rows", exact: true }).click(); await p.getByRole("button", { name: "Confirm import" }).click();
  await p.getByText("Imported 3 rows, replacing 2 of your edits.").waitFor();
  assert.equal(await p.evaluate(() => window.headers.at(-1)["x-import-replace"]), "2-3");
  // An earlier import can be undone from the list without touching the new one.
  await p.evaluate(body => { window.answer = { status: 200, body }; }, { receipt: { ...older, undone: true, undoAvailable: false } });
  await past.getByRole("button", { name: "Undo import" }).click(); await past.getByRole("button").waitFor({ state: "detached" });
  assert.equal(await p.evaluate(() => window.headers.at(-1)["x-import-batch"]), "older"); assert(await p.getByText("Imported 3 rows, replacing 2 of your edits.").isVisible());
  await done();
}
async function credits(width, rtl) {
  const { p, done } = await open(width, "#credits", { status: 200, body: {} }, rtl);
  const first = p.getByRole("region", { name: "First project" }), second = p.getByRole("region", { name: "Second project" });
  const role = (project, n) => project.getByRole("combobox", { name: `Credit ${n} role`, exact: true }), options = () => p.getByRole("option").allInnerTexts();
  const standard = ["Author", "Editor", "Translator", "Contributor", "Publisher"], add = project => project.getByRole("button", { name: "Add Credit" }).click();
  const clear = async box => { await box.click(); await box.fill(""); await box.press("Escape"); await box.press("ArrowDown"); };
  await add(first); await first.getByLabel("Name").fill("Synthetic One");
  await role(first, 1).fill("  Series   Advisor "); await role(first, 1).press("Enter");
  assert.equal(await role(first, 1).inputValue(), "Series Advisor", "spaces are tidied");
  await add(first); await clear(role(first, 2));
  assert.deepEqual(await options(), [...standard, "Series Advisor"], "this project's own role is suggested once");
  if (shots) await p.screenshot({ path: `${shots}/credits-${width}.png` });
  const heights = await p.getByRole("option").evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().height)); assert(heights.every(height => height >= 44));
  await role(first, 2).press("ArrowUp"); await role(first, 2).press("Enter"); await first.getByLabel("Name").nth(1).fill("Synthetic Two");
  // Different capitals are the same role; the other project never sees it.
  await role(first, 2).fill("series advisor"); await role(first, 2).press("Tab"); await clear(role(first, 2));
  assert.equal((await options()).filter(name => /series advisor/i.test(name)).length, 1); await role(first, 2).press("Escape");
  await add(second); await clear(role(second, 1)); assert.deepEqual(await options(), standard); await role(second, 1).press("Escape"); await role(second, 1).fill("Editor"); await role(second, 1).press("Enter");
  // Changing one row and removing the other takes the role out of the suggestions.
  await role(first, 2).fill("editor"); await role(first, 2).press("Enter"); assert.equal(await role(first, 2).inputValue(), "Editor");
  await p.reload(); assert.equal(await role(first, 1).inputValue(), "Series Advisor", "the role is kept with the credit");
  await first.getByRole("button", { name: "Remove credit 1" }).click(); await clear(role(first, 1)); assert.deepEqual(await options(), standard, "an unused role is still suggested");
  assert.equal(await p.locator("select").count(), 0); assert.equal(await p.getByLabel(/^Other/).count(), 0);
  await done();
}
try {
  await Promise.all([320, 390, 768, 1280].map(async width => { await importReview(width); await replacing(width, width === 390); await credits(width, width === 390); console.log(width, "import review in view and never saved, replacing own edits, past imports, export credit roles PASS"); }));
} finally { await browser.close(); }
