import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("app/projects/[slug]/project-progress.tsx", "utf8");
const tags = source.match(/<ChevronRight\b[^>]*\/>/g) ?? [];
assert.ok(tags.length > 0, "expected ChevronRight in project progress");
for (const tag of tags) {
  assert.match(tag, /rtl:rotate-180/, `ChevronRight must mirror in RTL: ${tag}`);
}
console.log("project progress RTL chevron checks passed");
