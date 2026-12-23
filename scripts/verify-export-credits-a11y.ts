import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const src = fs.readFileSync(path.join(process.cwd(), "app/projects/[slug]/export/credits-fields.tsx"), "utf8");
assert.match(src, /value=\{credit\.name\} autoComplete="name"/);
assert.match(src, /<p role="status" className="text-sm text-fg-secondary">You can add up to \{EXPORT_CREDIT_LIMIT\} manual credits\.<\/p>/);
assert.match(src, /aria-label=\{`Remove credit \$\{index \+ 1\}`\}/);
const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
assert.doesNotMatch(codeOnly, /#[0-9a-fA-F]{3,8}\b/, "must not introduce raw hex colors");
console.log("Export credits accessibility and status announcement checks passed.");
