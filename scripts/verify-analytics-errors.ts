import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const src = fs.readFileSync(path.join(process.cwd(), "app/components/analytics-preferences.tsx"), "utf8");
assert.match(src, /import \{ StatusNotice \} from "\.\/status-notice";/);
assert.match(src, /\{error && <StatusNotice tone="error">\{error\}<\/StatusNotice>\}/);
assert.match(src, /\{error && <div className="mt-2"><StatusNotice tone="error">\{error\}<\/StatusNotice><\/div>\}/);
assert.doesNotMatch(src, /\{error && <p role="status"[^>]*text-fg-secondary/);
const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
assert.doesNotMatch(codeOnly, /#[0-9a-fA-F]{3,8}\b/, "must not introduce raw hex colors");
console.log("Analytics preferences StatusNotice error handling checks passed.");
