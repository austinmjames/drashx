import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const src = fs.readFileSync(
  path.join(process.cwd(), "app/projects/[slug]/commentary/[book]/[chapter]/introductions/intro-article.tsx"),
  "utf8",
);
assert.match(src, /disabled:cursor-wait disabled:opacity-45.*disabled=\{pending\} aria-busy=\{pending \|\| undefined\}>\{parent\?"Post reply":"Add note"\}/);
assert.match(src, /disabled:cursor-wait disabled:opacity-45.*aria-label="Delete article" disabled=\{pending\|\|notePending\} aria-busy=\{pending \|\| undefined\}/);
const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
assert.doesNotMatch(codeOnly, /#[0-9a-fA-F]{3,8}\b/, "must not introduce raw hex colors");
console.log("Intro article pending/disabled button state checks passed.");
