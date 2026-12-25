// Renders one synthetic harness entry in Chromium at 320/390/768/1280 in light, dark and sepia (#332).
// Reports page errors, sideways overflow and controls under 44px. Optionally writes screenshots.
// Run: CHROMIUM_PATH=<chromium> node scripts/harness/view.mjs <entry.tsx> [screenshot-dir] [selector-to-click ...]
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { compile } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const executablePath = process.env.CHROMIUM_PATH;
const [entry, shots, ...clicks] = process.argv.slice(2);
if (!executablePath || !entry) throw new Error("Set CHROMIUM_PATH and name a harness entry.");
const root = resolve(import.meta.dirname, "../..");
const out = mkdtempSync(join(tmpdir(), "drashx-view-"));
const name = basename(entry).replace(/(-entry)?\.tsx$/u, "");
// Server actions cannot run in a static page; every call reports failure so error states can be seen.
const actions = { name: "server-actions", setup(b) {
  b.onLoad({ filter: /\.tsx?$/, namespace: "file" }, args => {
    if (args.path.includes("node_modules")) return;
    const source = readFileSync(args.path, "utf8");
    if (!/^\s*["']use server["']/u.test(source)) return;
    const names = [...source.matchAll(/export async function (\w+)/gu)].map(match => match[1]);
    return { loader: "js", contents: names.map(name => `export async function ${name}(){return {error:"Synthetic failure."}}`).join("\n") };
  });
} };
// No router is mounted in a static page, so navigation does nothing.
const navigation = { name: "navigation", setup(b) {
  b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: "navigation", namespace: "stub" }));
  b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ loader: "js", contents: 'const go=()=>{};export const useRouter=()=>({push:go,replace:go,refresh:go,back:go,prefetch:go});export const usePathname=()=>"/synthetic";export const useSearchParams=()=>new URLSearchParams();export const useParams=()=>({});export const redirect=go;export const notFound=go;' }));
} };
const result = await build({ plugins: [actions, navigation], entryPoints: [resolve(entry)], bundle: true, metafile: true, outfile: join(out, "app.js"), jsx: "automatic", tsconfig: join(root, "tsconfig.json"), nodePaths: [join(root, "node_modules")], define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" }, logLevel: "error", loader: { ".woff2": "dataurl" } });
const compiler = await compile(readFileSync(join(root, "app/globals.css"), "utf8"), { base: join(root, "app"), onDependency() {} });
const sources = Object.keys(result.metafile.inputs).filter(path => !path.includes("node_modules") && /\.tsx?$/u.test(path));
const candidates = new Scanner({}).scanFiles(sources.map(path => ({ content: readFileSync(resolve(path), "utf8"), extension: "tsx" })));
writeFileSync(join(out, "app.css"), compiler.build(candidates));
writeFileSync(join(out, "index.html"), '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="app.css"><body class="bg-canvas text-fg-primary"><div id="root"></div><script src="app.js"></script></body></html>');

const failures = [];
const browser = await chromium.launch({ executablePath, args: ["--no-sandbox"] });
try {
  await Promise.all([320, 390, 768, 1280].map(async width => {
    for (const theme of ["light", "dark", "sepia"]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      page.on("pageerror", error => failures.push(`${width}/${theme} ${error.message}`));
      await page.goto(pathToFileURL(join(out, "index.html")).href);
      await page.evaluate(value => { document.documentElement.classList.toggle("dark", value === "dark"); document.documentElement.dataset.theme = value; }, theme);
      for (const selector of clicks) await page.locator(selector).first().click({ timeout: 4000 }).catch(() => failures.push(`${width}/${theme} cannot open ${selector}`));
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (wide > 0) failures.push(`${width}/${theme} sideways overflow ${wide}px`);
      const small = await page.evaluate(() => [...document.querySelectorAll("button, summary, select, a.inline-flex, input:not([type=checkbox]):not([type=radio]):not([type=hidden]), label:has(input[type=checkbox])")].filter(node => { const box = node.getBoundingClientRect(); return box.width > 1 && box.height > 1 && box.height < 43.5; }).map(node => `${node.tagName} "${(node.getAttribute("aria-label") || node.textContent || "").trim().slice(0, 40)}"`));
      if (small.length) failures.push(`${width}/${theme} under 44px: ${[...new Set(small)].join(", ")}`);
      if (shots) await page.screenshot({ path: join(shots, `${name}-${width}-${theme}.png`), fullPage: true });
      await page.close();
    }
  }));
} finally { await browser.close(); }
if (failures.length) { console.error(failures.join("\n")); process.exitCode = 1; }
else console.log(`${name}: 12 viewport and theme cells pass.`);
