// Bundles one synthetic harness entry with the real styles into a static page and returns its address.
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { compile } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
import { build } from "esbuild";

export async function bundleHarness(entry, {plugins=[]}={}) {
  const root = resolve(import.meta.dirname, "../.."), out = mkdtempSync(join(tmpdir(), "drashx-harness-"));
  const { metafile } = await build({ entryPoints: [resolve(root, entry)], bundle: true, metafile: true, outfile: join(out, "app.js"), jsx: "automatic", tsconfig: join(root, "tsconfig.json"), nodePaths: [join(root, "node_modules")], define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" }, plugins, logLevel: "error", loader: { ".woff2": "dataurl" } });
  const compiler = await compile(readFileSync(join(root, "app/globals.css"), "utf8"), { base: join(root, "app"), onDependency() {} });
  const sources = Object.keys(metafile.inputs).filter(path => !path.includes("node_modules") && /\.tsx?$/u.test(path));
  writeFileSync(join(out, "app.css"), compiler.build(new Scanner({}).scanFiles(sources.map(path => ({ content: readFileSync(resolve(path), "utf8"), extension: "tsx" })))));
  writeFileSync(join(out, "index.html"), '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="app.css"><body class="bg-canvas text-fg-primary"><div id="root"></div><script src="app.js"></script></body></html>');
  return pathToFileURL(join(out, "index.html")).href;
}
