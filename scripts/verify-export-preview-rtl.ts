import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("app/projects/[slug]/export/book-layout-preview.tsx", "utf8");
const tags = source.match(/<Chevron(?:Left|Right)\b[^>]*\/>/g) ?? [];
assert.equal(tags.length, 2, "expected Previous and Next spread chevrons");
for (const tag of tags) {
  assert.match(tag, /rtl:rotate-180/, `spread chevron must mirror in RTL: ${tag}`);
}
assert.match(source,/<div dir="ltr" className="mx-auto grid w-full max-w-md grid-cols-2/u,"physical left/right book pages must not flip in RTL");
console.log("export book layout preview RTL chevrons and physical page order checks passed");
