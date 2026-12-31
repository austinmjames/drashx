/** AUS-145 source parser audit using optional jsdom 26.1.0 in an isolated local
 * environment. Reads exact public publisher components and writes metadata only.
 * Does not add a dependency to DrashX or launch a hosted/browser deployment.
 * Run: node scripts/audit-ginza-bbaw-2025-render.mjs /path/to/source-dir /path/to/jsdom/lib/api.js /path/to/output.json
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [src, domModule, output] = process.argv.slice(2);
if (!src || !domModule || !output) throw new Error("source dir, local jsdom module and output path required");
const fingerprints = {
  "ginza_smala_manuscripts.xml": "0180790d10dc3d7eb540e7f39efcbe80c7c0f553b5be4040214e0fa90ef9c1fd",
  "ginza_smala_translation_de.xml": "8863069699171efd25ba5caaf957805995e0a65105b2bf66d209e3cb7390b17a",
  "pages.docs.data.parsers.js": "4edf4675d2d684f033da025a4d609d7f04227e96320cdf7cc294f860d38b84a4",
  "pages.docs.ui.converttomandaic.js": "0cc0002fdc492e3c7f5f700e66a6af56b6003dc4c6843570a9b9f744c738754a",
  "utils.js": "826a00293dfa21b6625aca6e8aad5e8b9258393a9361a7507bf9ee6e1ed8e1cb",
};
const path = (name) => join(resolve(src), name);
const require = (condition, message) => { if (!condition) throw new Error(message); };
for (const [name, hash] of Object.entries(fingerprints)) {
  require(createHash("sha256").update(readFileSync(path(name))).digest("hex") === hash, "source drift: " + name);
}
const module = await import(pathToFileURL(resolve(domModule)));
const { JSDOM } = module.default ?? module;
const dom = new JSDOM("<!doctype html>"); // no runScripts, no resources or external requests
try {
  for (const k of ["DOMParser", "Node", "NodeFilter", "document", "window"]) {
    globalThis[k] = k === "window" ? dom.window : dom.window[k];
  }
  const parser = await import(pathToFileURL(path("pages.docs.data.parsers.js")));
  const converter = await import(pathToFileURL(path("pages.docs.ui.converttomandaic.js")));
  const { cleanXML } = await import(pathToFileURL(path("utils.js")));
  const native = readFileSync(path("ginza_smala_manuscripts.xml"), "utf8");
  const german = readFileSync(path("ginza_smala_translation_de.xml"), "utf8");
  require(!/<!DOCTYPE|<!ENTITY/i.test(native + german), "DTD/entities denied");
  const n = await parser.manuscriptXmlParser(native);
  const d = parser.translationXmlParser(german);
  require(n.manuscriptMap.size === 138 && d.translationMap.size === 138 && n.witnessesMap.size === 13, "unexpected source parser structure");

  const rows = [], chapterAnchors = [];
  for (let p = 1; p <= 138; p++) {
    const key = String(p);
    const nk = Object.keys(n.manuscriptMap.get(key) || {});
    const dk = Object.keys(d.translationMap.get(key) || {});
    rows.push({ page: p, nativeRenderedCount: nk.length, germanRenderedCount: dk.length,
      onlyNative: nk.filter(k => !dk.includes(k)), onlyGerman: dk.filter(k => !nk.includes(k)) });
    for (const c of d.chapterMap.get(key) || []) {
      chapterAnchors.push({ page: p, book: Number(c.bookNumber), chapter: Number(c.chapterNumber), afterLine: c.afterLine });
    }
  }
  require(chapterAnchors.length === 94 && new Set(chapterAnchors.map(c => c.book + ":" + c.chapter)).size === 94, "chapter marker drift");
  const count = (x) => rows.reduce((a, p) => a + p[x], 0);
  require(count("nativeRenderedCount") === 3382 && count("germanRenderedCount") === 3380, "rendered line count drift");
  const diffs = rows.filter(r => r.onlyNative.length || r.onlyGerman.length);
  require(JSON.stringify(diffs.map(r=>[r.page,r.onlyNative,r.onlyGerman])) === JSON.stringify([[61,["25"],[]],[108,["24"],[]]]), "render-key gap changed");
  const raw = new DOMParser().parseFromString(native, "text/xml");
  let currentPage = null, ordinal = 0, counter = 0;
  const blankMarkers = [];
  for (const node of raw.querySelectorAll("pb,lb")) {
    if (node.localName === "pb") { currentPage = Number(node.getAttribute("n")); ordinal = 0; counter = 0; continue; }
    ordinal++;
    if (!node.getAttribute("n")) counter++;
    let sibling = node, count = 0;
    while ((sibling = sibling.nextSibling)) {
      if (sibling.nodeName === "pb" || sibling.nodeName === "lb") break;
      if (sibling.nodeType === 3) { if (cleanXML(sibling.textContent)) count++; }
      else count++;
    }
    if (!count) blankMarkers.push({ page: currentPage, rawOrdinal: ordinal, lineKey: node.getAttribute("n") || String(counter), parent: node.parentNode.localName });
  }
  require(JSON.stringify(blankMarkers) === JSON.stringify([{page:34,rawOrdinal:17,lineKey:"17",parent:"p"}]), "blank native marker drift");

  const suffix = Object.keys(n.manuscriptMap.get("117")).filter(k => /[a-z]/.test(k));
  require(suffix.join(",") === "6a,6b,6c,6d,6e,6f,6g,6h,6i,6j,6k,6l", "suffix loss");
  require(chapterAnchors.some(c => c.book===3 && c.chapter===37 && c.page===117 && c.afterLine===6), "p117 §37 boundary");
  require(chapterAnchors.some(c => c.book===3 && c.chapter===38 && c.page===117 && c.afterLine==="6l"), "p117 §38 boundary");

  // Synthetic symbols only; do not export real text or apparent native script.
  const synthetic = ["abgd ḏ š ṭ ṣ ẖ","kd","[ab]","ā","u\u0304","ḥ","ȧ"].map(s=>({input:s,output:converter.mandaicConverter.convertText(s)}));
  require(synthetic[0].output==="ࡀࡁࡂࡃ ࡖ ࡔ ࡈ ࡑ ࡇ" && synthetic[1].output==="ࡗ", "converter mapping drift");
  require(synthetic[2].output==="[ab]" && synthetic[3].output==="ā" && synthetic[4].output==="ū" && synthetic[5].output==="ḥ" && synthetic[6].output==="ȧ", "unmapped symbol behavior drift");
  const result = {
    researchOnly:true, ingestApproved:false, method:"Exact live publisher parser executed via jsdom 26.1.0, not a native browser or semantic check; source text was read in local process but never serialized.",
    sourceHashes:fingerprints, nativeRenderedCount:count("nativeRenderedCount"), germanRenderedCount:count("germanRenderedCount"),
    rows, chapterAnchors, nativeBlankMarkers:blankMarkers, p117SuffixLineKeys:suffix, syntheticConverterExamples:synthetic,
    limitations:["Same displayed key is not semantic equivalence", "Raw p34 marker 17 is skipped in source rendering; no automatic re-alignment", "p61 native line 25 and p108 native line 24 lack German keys", "Keep p117 suffixes as strings and XML order; never coerce or add one to an alphanumeric anchor", "Actual Mandaic font/bidi and content accuracy are not tested"]
  };
  writeFileSync(output,JSON.stringify(result,null,2)+"\n");
  console.log("Publisher parser metadata PASS: 138 pages, 94 chapter markers, 13 witnesses; 2 rendered key gaps and 1 skipped raw marker identified. No native browser/ingest clearance.");
} finally {
  dom.window.close();
}
