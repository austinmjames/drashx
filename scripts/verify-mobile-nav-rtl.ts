import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

for (const rel of [
  "app/components/mobile-workspace-navigation.tsx",
  "app/components/mobile-header-actions.tsx",
]) {
  const src = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
  assert.match(src, /<ChevronRight[^>]*rtl:rotate-180/, `${rel} must mirror directional ChevronRight in RTL`);
  assert.match(src, /focus-visible:outline/, `${rel} must keep keyboard focus rings`);
  const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(codeOnly, /#[0-9a-fA-F]{3,8}\b/, `${rel} must not introduce raw hex colors`);
}
console.log("Mobile navigation RTL chevron and focus ring checks passed.");
