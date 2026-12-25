import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("app/projects/[slug]/commentary/[book]/[chapter]/studio-shell.tsx", "utf8");
const tags = source.match(/<Chevron(?:Left|Right)\b[^>]*\/>/g) ?? [];
assert.equal(tags.length, 1, "expected the return chevron in studio shell");
assert.match(source, /<ExpandCollapse name=\{desktopPaneName\} side="end"/, "the pane uses the shared control, which mirrors itself (verify-expand-collapse.tsx)");
for (const tag of tags) {
  assert.match(tag, /rtl:rotate-180/, `studio shell chevron must mirror in RTL: ${tag}`);
}
console.log("studio shell RTL chevron checks passed");
