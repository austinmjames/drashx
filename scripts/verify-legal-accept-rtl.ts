import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("app/legal/accept/page.tsx", "utf8");
const tags = source.match(/<ChevronRight\b[^>]*\/>/g) ?? [];
assert.ok(tags.length > 0, "expected ChevronRight in legal accept page");
for (const tag of tags) {
  assert.match(tag, /rtl:rotate-180/, `ChevronRight must mirror in RTL: ${tag}`);
}
console.log("legal accept RTL chevron checks passed");
