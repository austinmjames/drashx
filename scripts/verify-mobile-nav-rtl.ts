import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

for (const rel of [
  "app/components/mobile-workspace-navigation.tsx",
]) {
  const src = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
  assert.match(src, /<ChevronRight[^>]*rtl:rotate-180/, `${rel} must mirror directional ChevronRight in RTL`);
  assert.match(src, /focus-visible:outline/, `${rel} must keep keyboard focus rings`);
  assert.match(src, /<button[^>]*aria-label=\{guest\?"More":"Profile"\}/, `${rel} must keep the Profile/More trigger name independent of its avatar`);
  assert.match(src, /<GuardedWorkspaceLink[^>]*aria-label=\{label\}/, `${rel} must keep the View profile row name independent of its avatar`);
  assert.match(src, /max-\[369px\]:grid-cols-\[repeat\(3,minmax\(0,1fr\)\)_minmax\(0,1\.4fr\)_minmax\(0,1fr\)\]/, `${rel} must reserve space for Notifications on narrow phones`);
  const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(codeOnly, /#[0-9a-fA-F]{3,8}\b/, `${rel} must not introduce raw hex colors`);
}
console.log("Mobile navigation RTL chevron and focus ring checks passed.");
