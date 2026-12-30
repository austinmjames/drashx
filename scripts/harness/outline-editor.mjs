// Claude (#159): builds the outline editor into a temporary static page and drives it in Chromium.
// Run: CHROMIUM_PATH=<chromium> node scripts/harness/outline-editor.mjs [screenshot-dir]
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { compile } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const executablePath = process.env.CHROMIUM_PATH;
if (!executablePath) throw new Error("Set CHROMIUM_PATH.");
const root = resolve(import.meta.dirname, "../..");
const shots = process.argv[2];
const out = mkdtempSync(join(tmpdir(), "outline-editor-"));
await build({ entryPoints: [join(root, "scripts/harness/outline-editor-entry.tsx")], bundle: true, outfile: join(out, "app.js"), jsx: "automatic", tsconfig: join(root, "tsconfig.json"), define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" }, logLevel: "warning" });
const compiler = await compile(readFileSync(join(root, "app/globals.css"), "utf8"), { base: join(root, "app"), onDependency() {} });
const scanner = new Scanner({ sources: [{ base: join(root, "app/components"), pattern: "*.{ts,tsx}", negated: false }, { base: join(root, "scripts/harness"), pattern: "outline-editor-entry.tsx", negated: false }] });
writeFileSync(join(out, "app.css"), compiler.build(scanner.scan()));
writeFileSync(join(out, "index.html"), '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="app.css"><body class="bg-canvas text-fg-primary"><div id="root"></div><script src="app.js"></script></body></html>');

const failures = [];
const check = (ok, name) => { if (!ok) failures.push(name); };
const browser = await chromium.launch({ executablePath, args: ["--no-sandbox"] });
let cells = 0;
try {
  for (const width of [320, 390, 768, 1280]) for (const theme of ["light", "dark"]) for (const dir of ["ltr", "rtl"]) {
    const at = `${width}/${theme}/${dir}`;
    const context = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: width < 768 });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    await page.goto(pathToFileURL(join(out, "index.html")).href);
    await page.evaluate(([theme, dir]) => { document.documentElement.classList.toggle("dark", theme === "dark"); document.documentElement.dir = dir; }, [theme, dir]);
    const state = name => page.locator("#state").getAttribute(`data-${name}`);
    const tool = name => page.getByRole("button", { name, exact: true });
    const row = name => page.locator("button[aria-pressed]").filter({ hasText: name });
    const act = locator => width < 768 ? locator.tap({ force: true }) : locator.click({ force: true });
    const focused = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent);
    const original = await state("order");

    await act(tool("Move up"));
    check(await state("writes") === "0", `${at} nothing happens without a selection`);
    // Keyboard: select a row, then use the toolbar. Focus stays on the button through the move.
    await row("Part two").focus();
    await page.keyboard.press("Enter");
    check(await row("Part two").getAttribute("aria-pressed") === "true", `${at} keyboard select`);
    await tool("Move up").focus();
    await page.keyboard.press("Enter");
    check(await state("writes") === "1" && await focused() === "Move up", `${at} focus kept after move`);
    check(await tool("Move up").getAttribute("aria-disabled") === "true", `${at} first item cannot move up`);
    await page.keyboard.press("Enter");
    check(await state("writes") === "1", `${at} invalid move does nothing`);
    check((await page.getByRole("region", { name: "Manuscript outline" }).getByRole("status").textContent()) === "Part two moved up.", `${at} move announced`);
    await act(tool("Move down"));
    await act(tool("Move in a level"));
    check(JSON.parse(await state("order")).find(x => x[0] === "b")[1] === "a", `${at} demote`);
    await act(tool("Move out a level"));
    check(JSON.parse(await state("order")).find(x => x[0] === "b")[1] === null, `${at} promote`);
    for (let i = 0; i < 4; i++) await act(tool("Undo last move"));
    check(await state("same") === "true", `${at} undo restores the exact draft`);

    // Demoting into a closed branch opens it.
    await act(page.getByRole("button", { name: "Subsections of Part one" }));
    check(await row("מָבוֹא").count() === 0, `${at} collapse`);
    await act(row("Part two"));
    await act(tool("Move in a level"));
    check(await row("Part two").isVisible() && await row("מָבוֹא").count() === 1, `${at} demote reveals the moved section`);
    // Closing a branch that holds the selection selects the branch.
    await act(page.getByRole("button", { name: "Subsections of Part one" }));
    check(await row("Part one").getAttribute("aria-pressed") === "true", `${at} hidden selection moves to the branch`);
    await act(tool("Discard changes"));
    check(await state("same") === "true" && await state("order") === original && await state("cancelled") === "1", `${at} cancel restores the exact draft`);
    check(await tool("Undo last move").getAttribute("aria-disabled") === "true", `${at} no history after cancel`);

    check(await page.evaluate(() => new Set([...document.querySelectorAll("[role=toolbar] button")].map(e => e.getBoundingClientRect().top)).size === 1), `${at} toolbar on one row`);
    check(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${at} no sideways scroll`);
    check(await page.evaluate(() => [...document.querySelectorAll("button")].every(e => { const r = e.getBoundingClientRect(); return r.height >= 44 && r.width >= 44 && r.left >= 0 && r.right <= innerWidth; })), `${at} 44px targets inside viewport`);
    check(await row("מָבוֹא").count() === 0 || await row("מָבוֹא").locator("span").evaluate(e => getComputedStyle(e).direction) === "rtl", `${at} Hebrew is right to left`);
    if (shots && dir === (width === 390 ? "rtl" : "ltr")) {
      await act(page.getByRole("button", { name: "Subsections of Part one" }));
      await act(row("Part two"));
      await page.screenshot({ path: join(shots, `outline-${width}-${theme}.png`) });
    }
    check(errors.length === 0, `${at} console errors: ${errors[0]}`);
    cells++;
    await context.close();
  }
} finally { await browser.close(); }
console.log(`${cells} viewport/theme/direction cells; ${failures.length} failures`);
for (const failure of failures) console.log("FAIL", failure);
if (failures.length) process.exitCode = 1;
