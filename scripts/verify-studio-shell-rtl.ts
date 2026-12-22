import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("app/projects/[slug]/commentary/[book]/[chapter]/studio-shell.tsx", "utf8");
const tags = source.match(/<Chevron(?:Left|Right)\b[^>]*\/>/g) ?? [];
assert.equal(tags.length, 3, "expected return + toggle chevrons in studio shell");
for (const tag of tags) {
  assert.match(tag, /rtl:rotate-180/, `studio shell chevron must mirror in RTL: ${tag}`);
}
console.log("studio shell RTL chevron checks passed");
