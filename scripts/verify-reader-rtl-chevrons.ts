import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

for (const rel of [
  "app/components/public-breadcrumbs.tsx",
  "app/components/reader-browser.tsx",
  "app/browse/[[...path]]/page.tsx",
]) {
  const src = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
  const tags = src.match(/<ChevronRight[^>]*>/g) ?? [];
  assert.ok(tags.length > 0, `${rel} should contain ChevronRight`);
  for (const tag of tags) {
    assert.match(tag, /rtl:rotate-180/, `${rel} ChevronRight must mirror in RTL: ${tag}`);
  }
  const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(codeOnly, /#[0-9a-fA-F]{3,8}\b/, `${rel} must not introduce raw hex colors`);
}
console.log("Reader, browser, and breadcrumb RTL chevron checks passed.");
