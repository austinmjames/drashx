// Claude (#156): builds the picker into a temporary static page and drives it in Chromium.
// Run: CHROMIUM_PATH=<chromium> node scripts/harness/citation-picker.mjs [screenshot-dir]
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
const out = mkdtempSync(join(tmpdir(), "citation-picker-"));
await build({ entryPoints: [join(root, "scripts/harness/citation-picker-entry.tsx")], bundle: true, outfile: join(out, "app.js"), jsx: "automatic", tsconfig: join(root, "tsconfig.json"), define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" }, logLevel: "warning" });
const compiler = await compile(readFileSync(join(root, "app/globals.css"), "utf8"), { base: join(root, "app"), onDependency() {} });
const scanner = new Scanner({ sources: [{ base: join(root, "app/components"), pattern: "*.{ts,tsx}", negated: false }, { base: join(root, "scripts/harness"), pattern: "*.tsx", negated: false }] });
writeFileSync(join(out, "app.css"), compiler.build(scanner.scan()));
writeFileSync(join(out, "index.html"), '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="app.css"><body class="bg-canvas text-fg-primary"><div id="root"></div><script src="app.js"></script></body></html>');

const failures = [];
const check = (ok, name) => { if (!ok) failures.push(name); };
const browser = await chromium.launch({ executablePath, args: ["--no-sandbox"] });
let cells = 0;
try {
  for (const width of [320, 390, 768, 1280]) for (const theme of ["light", "dark"]) {
    const at = `${width}/${theme}`;
    const page = await browser.newPage({ viewport: { width, height: width < 768 ? 640 : 900 } });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    await page.goto(pathToFileURL(join(out, "index.html")).href);
    if (theme === "dark") await page.evaluate(() => document.documentElement.classList.add("dark"));
    const result = () => page.locator("#result").textContent();
    const focused = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label") || document.activeElement?.id || document.activeElement?.getAttribute("type") || document.activeElement?.textContent?.trim());
    const dialogs = () => page.locator("dialog[open]").count();
    const open = async () => { await page.focus("#opener"); await page.keyboard.press("Enter"); await page.locator("dialog[open]").waitFor(); };

    await open();
    check(await focused() === "Search by title or author", `${at} focus starts in search`);
    check(await page.getByRole("button", { name: "Use source" }).isDisabled(), `${at} confirm disabled at first`);
    await page.keyboard.press("Enter");
    check(await dialogs() === 1 && await result() === "none", `${at} Enter in search does nothing`);
    const box = await page.locator("dialog").boundingBox();
    check(box.x >= 0 && box.x + box.width <= width && box.y >= 0 && box.y + box.height <= page.viewportSize().height, `${at} dialog inside viewport`);
    const wide = await page.evaluate(() => [...document.querySelectorAll("dialog, dialog *:not(.sr-only)")].filter(e => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map(e => `${e.tagName}.${e.className} ${e.scrollWidth}>${e.clientWidth}`));
    check(wide.length === 0, `${at} no sideways scroll ${wide.join(" ; ")}`);
    check(await page.getByRole("button", { name: "Use source" }).isVisible() && (await page.getByRole("button", { name: "Use source" }).boundingBox()).y < page.viewportSize().height, `${at} footer reachable`);
    check(await page.evaluate(() => [...document.querySelectorAll("dialog [role=radiogroup] label")].every((e, i, all) => e.scrollHeight <= e.clientHeight + 1 && (!i || e.getBoundingClientRect().top >= all[i - 1].getBoundingClientRect().bottom))), `${at} rows do not overlap`);
    if (shots) await page.screenshot({ path: join(shots, `picker-${width}-${theme}.png`) });
    await page.keyboard.press("Escape");
    check(await dialogs() === 0 && await result() === "cancelled" && await focused() === "opener", `${at} Escape cancels and returns focus`);

    // Keyboard only: search, move with arrows, confirm.
    await open();
    await page.keyboard.type("filler volume 3");
    check((await page.getByRole("dialog").getByRole("status").filter({ hasText: /source/ }).textContent()) === "4 sources", `${at} status counts results`);
    for (let i = 0; i < 3 && await focused() !== "radio"; i++) await page.keyboard.press("Tab");
    check(await focused() === "radio", `${at} radios reachable by Tab`);
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowDown");
    const chosen = await page.locator("input[type=radio]:checked").getAttribute("value");
    check(chosen === await page.locator("input[type=radio]").nth(1).getAttribute("value"), `${at} arrows move selection`);
    await page.keyboard.press("Enter");
    check(await dialogs() === 0 && await result() === chosen && await focused() === "opener", `${at} Enter on a source returns its id and focus`);

    // A selection hidden by search cannot be confirmed; Cancel returns no id.
    await open();
    await page.keyboard.type("ruth");
    check(await page.getByRole("button", { name: "Use source" }).isDisabled(), `${at} hidden selection cannot be confirmed`);
    await page.getByRole("searchbox").fill("zzz");
    check((await page.getByRole("dialog").getByRole("status").filter({ hasText: /source/ }).textContent()) === "No sources match.", `${at} no-match state`);
    await page.getByRole("searchbox").fill("מבוא");
    check(await page.locator("input[type=radio]").count() === 1, `${at} Hebrew search`);
    check(await page.locator("[role=radiogroup] span[dir=auto]").first().evaluate(e => getComputedStyle(e).direction) === "rtl", `${at} Hebrew title is right to left`);
    await page.getByRole("button", { name: "Cancel" }).click();
    check(await result() === "cancelled" && await focused() === "opener", `${at} Cancel returns no id`);

    // Type filter: the shared menu works inside the dialog and its Escape does not close the picker.
    await open();
    await page.getByRole("combobox", { name: "Source type" }).click();
    await page.keyboard.press("Escape");
    check(await dialogs() === 1 && await page.getByRole("listbox").count() === 0, `${at} Escape closes the menu only`);
    await page.getByRole("combobox", { name: "Source type" }).click();
    await page.getByRole("option", { name: "Web pages" }).click();
    check(await page.locator("input[type=radio]").count() === 1, `${at} type filter`);
    const undersized = await page.evaluate(() => [...document.querySelectorAll("dialog button, dialog label")].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height < 44; }).length);
    check(undersized === 0, `${at} 44px targets`);
    check(errors.length === 0, `${at} console errors: ${errors[0]}`);
    cells++;
    await page.close();
  }
} finally { await browser.close(); }
console.log(`${cells} viewport/theme cells; ${failures.length} failures`);
for (const failure of failures) console.log("FAIL", failure);
if (failures.length) process.exitCode = 1;
