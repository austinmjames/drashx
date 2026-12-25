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
console.log("Page frame checks passed.");
