// A long public project scope scrolls inside its own list; a short one keeps its natural height (#653).
// Run: CHROMIUM_PATH=<chromium> node scripts/harness/project-scope.mjs [screenshot-dir]
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { compile } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const executablePath = process.env.CHROMIUM_PATH, shots = process.argv[2];
if (!executablePath) throw new Error("Set CHROMIUM_PATH.");
const root = resolve(import.meta.dirname, "../.."), out = mkdtempSync(join(tmpdir(), "drashx-scope-"));
const result = await build({ entryPoints: [join(root, "scripts/harness/project-scope-entry.tsx")], bundle: true, metafile: true, outfile: join(out, "app.js"), jsx: "automatic", tsconfig: join(root, "tsconfig.json"), define: { "process.env.NODE_ENV": '"production"' }, logLevel: "error" });
const compiler = await compile(readFileSync(join(root, "app/globals.css"), "utf8"), { base: join(root, "app"), onDependency() {} });
const sources = Object.keys(result.metafile.inputs).filter(path => !path.includes("node_modules") && /\.tsx?$/u.test(path));
writeFileSync(join(out, "app.css"), compiler.build(new Scanner({}).scanFiles(sources.map(path => ({ content: readFileSync(resolve(path), "utf8"), extension: "tsx" })))));
writeFileSync(join(out, "index.html"), '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="app.css"><body class="bg-canvas text-fg-primary"><div id="root"></div><script src="app.js"></script>');

const browser = await chromium.launch({ executablePath, args: ["--no-sandbox"] });
try {
  await Promise.all([[320, 640], [390, 844], [740, 360], [1280, 800]].map(async ([width, height]) => {
    for (const scheme of ["light", "dark"]) for (const dir of ["ltr", "rtl"]) for (const texts of [0, 4, 70]) {
      const at = `${width}x${height} ${scheme} ${dir} ${texts}`, page = await browser.newPage({ viewport: { width, height } }), errors = [];
      page.setDefaultTimeout(5000); page.on("pageerror", error => errors.push(error.message));
      await page.goto(`${pathToFileURL(join(out, "index.html")).href}?texts=${texts}`);
      await page.evaluate(([dark, dir]) => { document.documentElement.classList.toggle("dark", dark); document.documentElement.dir = dir; }, [scheme === "dark", dir]);
      const scope = page.getByRole("region", { name: "Project scope and completion" }), list = scope.getByRole("region", { name: "Texts in this project" });
      await scope.getByText(/^24(\.\d)?% complete$/).first().waitFor();
      if (!texts) { assert.equal(await scope.getByRole("button").count(), 0, at); await page.close(); continue; }
      const closed = (await scope.boundingBox()).height, toggle = scope.getByRole("button"); assert.equal(await list.isVisible(), false);
      await toggle.click(); await list.waitFor();
      const size = () => list.evaluate(item => ({ seen: item.clientHeight, all: item.scrollHeight, top: item.scrollTop, sideways: item.scrollWidth - item.clientWidth }));
      const open = await size(); assert(open.sideways <= 0 && await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${at}: sideways overflow`);
      assert(open.seen <= Math.min(384, height * .6) + 1, `${at}: list is ${open.seen}px`);
      if (texts === 4 && height > 600 && width > 320) assert.equal(open.seen, open.all, `${at}: a short list should not scroll`);
      if (texts === 70) {
        assert(open.all > open.seen * 5, at);
        // The keyboard reaches the last text without moving the page.
        await list.focus(); const page0 = await page.evaluate(() => scrollY); await page.keyboard.press("End"); await page.waitForFunction(item => item.scrollTop + item.clientHeight >= item.scrollHeight - 1, await list.elementHandle());
        assert(await list.getByText("Synthetic book 70", { exact: true }).isVisible()); assert.equal(await page.evaluate(() => scrollY), page0, `${at}: the page moved`);
        if (height > 400) { const box = await toggle.boundingBox(); assert(box.y >= 0 && box.y + box.height <= height, `${at}: collapse is out of view`); }
        // At the end of the list the wheel goes on down the page, so nobody is caught in it.
        const box = await list.boundingBox(); await page.mouse.move(box.x + box.width / 2, box.y + Math.min(box.height, height - box.y) / 2);
        await page.waitForTimeout(400); await page.mouse.wheel(0, 200); await page.waitForFunction(before => scrollY > before, page0); await page.evaluate(() => scrollTo(0, 0));
      }
      if (shots && dir === "ltr") await page.screenshot({ path: join(shots, `scope-${width}-${scheme}-${texts}.png`) });
      await toggle.click(); assert.equal(await list.isVisible(), false); assert.equal((await scope.boundingBox()).height, closed, `${at}: closed height changed`); assert.equal(await page.evaluate(() => scrollY), 0);
      assert.deepEqual(errors, [], at); await page.close();
    }
    console.log(`${width}x${height}: project scope with 0, 4 and 70 texts, light and dark, both directions PASS`);
  }));
} finally { await browser.close(); }
