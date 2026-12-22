import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("app/register/registration-form.tsx", "utf8");
const match = source.match(/<input[^>]*name="email"[^>]*\/>/);
assert.ok(match, "registration form must render email input");
const tag = match[0];
assert.match(tag, /type="email"/);
assert.match(tag, /autoComplete="email"/);
assert.match(tag, /autoCapitalize="none"/);
assert.match(tag, /autoCorrect="off"/);
assert.match(tag, /spellCheck=\{false\}/);
console.log("registration email mobile input checks passed");
