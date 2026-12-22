import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

for (const file of [
  "app/read/sections/page.tsx",
  "app/read/sections/[work]/[[...segments]]/page.tsx",
]) {
  const source = readFileSync(file, "utf8");
  const tags = source.match(/<ChevronRight\b[^>]*\/>/g) ?? [];
  assert.ok(tags.length > 0, `${file} must include ChevronRight`);
  for (const tag of tags) {
    assert.match(tag, /rtl:rotate-180/, `${file} ChevronRight must mirror in RTL: ${tag}`);
  }
}
console.log("section reader RTL chevron checks passed");
