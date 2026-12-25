import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const pageSrc = fs.readFileSync(path.join(process.cwd(), "app/login/page.tsx"), "utf8");
const confirmationSrc = fs.readFileSync(path.join(process.cwd(), "app/register/check-email/page.tsx"), "utf8");
assert.match(confirmationSrc, /href=\{\`\/login\?next=\$\{target\}&notice=confirm\`\}/);
const fieldsSrc = fs.readFileSync(path.join(process.cwd(), "app/login/login-fields.tsx"), "utf8");

// #428 (#332): Confirmation notice is announced as a status region
assert.match(pageSrc, /<p role="status" className="text-sm leading-6 text-fg-secondary">/);

// #428 (#332): Secondary navigation link keeps 44px target and visible keyboard focus ring
assert.match(pageSrc, /inline-flex min-h-11 items-center gap-2 rounded-lg px-1 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring/);

// #332: Confirmation recovery is keyboard-visible and context-only.
assert.match(pageSrc, /notice === "confirm" \|\| error === "confirm-failed" \? \(\s*<Link href=\{\`\/register\/check-email/);
assert.match(pageSrc, /href=\{`\/register\/check-email[^\n]+min-h-11[^\n]+focus-visible:outline-focus-ring[^\n]+Didn’t receive a confirmation email/);

// #428 (#332): Mobile email input disables autocapitalization/autocorrect/spellcheck
assert.match(fieldsSrc, /name="email"[^>]*autoCapitalize="none"/);
assert.match(fieldsSrc, /name="email"[^>]*autoCorrect="off"/);
assert.match(fieldsSrc, /name="email"[^>]*spellCheck=\{false\}/);

// Credential errors mark both fields aria-invalid without altering autocomplete
assert.match(fieldsSrc, /name="email"[^>]*aria-invalid=\{error === "credentials" \|\| undefined\}/);
assert.match(fieldsSrc, /name="password"[^>]*aria-invalid=\{error === "credentials" \|\| undefined\}/);
assert.match(fieldsSrc, /autoComplete="email"/);
assert.match(fieldsSrc, /autoComplete="current-password"/);

// No raw hex colors introduced
for (const [name, src] of [["page.tsx", pageSrc], ["login-fields.tsx", fieldsSrc]]) {
  const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(codeOnly, /#[0-9a-fA-F]{3,8}\b/, `${name} must not introduce raw hex colors`);
}

console.log("Login confirmation status, focus ring, mobile email input, and aria-invalid checks passed.");
