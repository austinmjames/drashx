import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pageFrame } from "../app/components/page-frame";

/** Pages with a deliberate frame of their own: marketing, the reader, side-by-side passages, the export studio,
 * a public profile that widens beside its card, and centred "not available" notices. */
const own = new Set([
  "app/page.tsx", "app/pricing/page.tsx", "app/for/audience-landing.tsx", "app/research/panels/page.tsx",
  "app/projects/[slug]/export/page.tsx", "app/people/[handle]/page.tsx", "app/community-intent/page.tsx",
  "app/published-projects/[publicId]/page.tsx", "app/published-research/[publicId]/page.tsx",
]);
const files = execFileSync("git", ["ls-files", "app/*.tsx"], { encoding: "utf8" }).trim().split("\n");
assert.ok(files.length > 200);
for (const file of files) {
  const source = readFileSync(file, "utf8");
  if (!own.has(file)) assert.doesNotMatch(source, /<main\b[^>]*className=(?:"|\{`)mx-auto/, `${file}: use pageFrame() so titles line up between pages`);
  for (const [, name] of source.matchAll(/<summary\b[^>]*className=(?:"([^"]*)")/g))
    assert.match(name, /list-none/, `${file}: use DisclosureSummary, not the browser's own triangle`);
}
assert.match(pageFrame(), /max-w-3xl/);
assert.match(pageFrame("wide", "x"), /max-w-6xl x$/);

// The side rail's place is kept while a page with a varying address streams its skeleton. The homepage has no rail, so
// its skeleton must stay marked, and a reader page keeps the place after its text arrives. (#713)
const css = readFileSync("app/globals.css", "utf8"), reader = readFileSync("app/read/[book]/[chapter]/page.tsx", "utf8");
assert.match(readFileSync("app/page.tsx", "utf8"), /data-home-skeleton/);
assert.match(css, /\[data-dx-route-content\]:has\(> template:first-child\):not\(:has\(\[data-home-skeleton\]\)\)[^{]*\{\s*margin-inline-start: 3\.5rem;/);
assert.equal(reader.match(/<main\b/g)?.length, reader.match(/<main data-dx-public-reader\b/g)?.length, "every public reader <main> keeps the rail's place");
console.log("Page frame checks passed.");
