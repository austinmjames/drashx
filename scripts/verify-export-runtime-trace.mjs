import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";

const root = process.cwd();
const trace = resolve(root,".next/server/app/projects/[slug]/export/pdf/route.js.nft.json");
const normalPath = path => path.replaceAll("\\","/");
const paths = JSON.parse(readFileSync(trace,"utf8")).files.map(file=>normalPath(relative(root,resolve(dirname(trace),file))));
const playwright = paths.filter(file=>file.startsWith("node_modules/playwright-core/"));
assert(playwright.includes("node_modules/playwright-core/browsers.json"),"The exported function must include Playwright's browser registry");
assert(paths.some(file=>file.startsWith("node_modules/@sparticuz/chromium/bin/") && file.includes("chromium")),"The PDF function must include its Chromium binary");
const isolated = mkdtempSync(join(tmpdir(),"drashx-export-trace-"));
try {
  for (const file of playwright) {
    const target=join(isolated,file);
    mkdirSync(dirname(target),{recursive:true});
    copyFileSync(resolve(root,file),target);
  }
  const load=createRequire(join(isolated,"entry.cjs"));
  assert(normalPath(relative(isolated,load.resolve("playwright-core"))).startsWith("node_modules/playwright-core/"));
  assert.equal(typeof load("playwright-core").chromium.launch,"function");
  console.log("Playwright starts from the export route's isolated production trace.");
} finally { rmSync(isolated,{recursive:true,force:true}); }
