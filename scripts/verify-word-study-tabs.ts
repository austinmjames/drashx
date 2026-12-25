import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const src = fs.readFileSync(path.join(process.cwd(), "app/components/word-study-tabs.tsx"), "utf8");

// Existing #64 core tab & language toggle invariants
assert.match(src, /role="tablist"/);
assert.match(src, /role="tab"/);
assert.match(src, /role="tabpanel"/);
assert.match(src, /ArrowLeft.*ArrowRight/);
assert.match(src, /lang=\{match\.lang\}/);
assert.match(src, /dir=\{match\.lang === "he" \? "rtl" : "ltr"\}/);

// Regression checks for pagination failure retry & keyboard accessibility
assert.match(src, /page\?\.next != null && !failed/, "hide duplicate Load more button while error notice shows Try again");
assert.match(src, /More references could not be loaded\./, "distinguish pagination error from initial load error");
assert.match(src, /if \(page\?\.next != null\) \{ void more\(\); return; \}/, "Try again must retry loading the next page when pagination fails");
assert.match(
  src,
  /min-h-11 w-fit rounded-full px-3 font-semibold text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring/,
  "Try again button must keep 44px touch target and visible focus ring",
);
assert.doesNotMatch(src, /\{!page && <button[^>]*>Try again<\/button>\}/, "Try again must not be hidden after pagination failure");

// No raw hex colors introduced
const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
assert.doesNotMatch(codeOnly, /#[0-9a-fA-F]{3,8}\b/, "must not introduce raw hex colors");

console.log("Word-study tabs pagination retry and accessibility checks passed.");
