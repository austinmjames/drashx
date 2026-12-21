import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const layout = readFileSync("app/layout.tsx", "utf8");
const fallback = "RWHuu2KQgsJlR3iEq59d2mAznwvjUYv575kNmgsq-vc";

assert.match(layout, /verification:\s*\{\s*google:/);
assert.match(layout, /process\.env\.GOOGLE_SITE_VERIFICATION/);
assert.match(layout, new RegExp(fallback));
assert.equal(
  (layout.match(/verification:\s*\{\s*google:/g) ?? []).length,
  1,
  "the root layout should emit one Google verification value",
);

console.log("Verified the root layout still emits the Search Console verification tag.");
