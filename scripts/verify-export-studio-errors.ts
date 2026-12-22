import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const src = fs.readFileSync(path.join(process.cwd(), "app/projects/[slug]/export/studio.tsx"), "utf8");

// Issue #429 (#332): ExportStudio must surface failed save/preview errors once via StatusNotice tone="error"
assert.match(src, /import \{ StatusNotice \} from "@\/app\/components\/status-notice";/);
assert.match(src, /\{message && <StatusNotice tone="error">\{message\}<\/StatusNotice>\}/);
assert.doesNotMatch(src, /<p aria-live="polite" className="text-sm text-fg-secondary">\{message\}<\/p>/);
assert.doesNotMatch(
  src,
  /showActionToast\(text,\s*"error"\)/,
  "failed save must not duplicate the inline error in a toast",
);

// Preserve existing success toast verified by scripts/verify-export-guide.mjs
assert.match(src, /showActionToast\("Project defaults saved\."\);/);

// No raw hex colors introduced
const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
assert.doesNotMatch(codeOnly, /#[0-9a-fA-F]{3,8}\b/, "must not introduce raw hex colors");

console.log("Export studio single inline StatusNotice error handling checks passed.");
