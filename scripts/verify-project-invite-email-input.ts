import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("app/projects/[slug]/page.tsx", "utf8");
const match = source.match(/<input[^>]*name="email"[^>]*\/>/);
assert.ok(match, "project page must render invite email input");
const tag = match[0];
assert.match(tag, /type="email"/);
assert.match(tag, /autoCapitalize="none"/);
assert.match(tag, /autoCorrect="off"/);
assert.match(tag, /spellCheck=\{false\}/);
console.log("project invite email mobile input checks passed");
