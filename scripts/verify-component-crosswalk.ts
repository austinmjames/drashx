import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
/** Every sheet row appears once, the totals add up, and each file named still exists. */
const text = readFileSync("docs/COMPONENT-CROSSWALK.md", "utf8");
const rows = [...text.matchAll(/^\| ([A-Z]+-\d{2}) \| .+? \| (Shared|One place|Partly|Not built|Decided against) \| (?:`([^`]+)`)? ?\|/gm)];
assert.equal(rows.length, 137); assert.equal(new Set(rows.map(row => row[1])).size, 137);
for (const [, id, , file] of rows) if (file) assert.ok(existsSync(file), `${id}: ${file} moved; update docs/COMPONENT-CROSSWALK.md`);
for (const status of ["Shared", "One place", "Partly", "Not built", "Decided against"]) assert.equal(Number(new RegExp(`^\\| ${status} \\| .+? \\| (\\d+) \\|$`, "m").exec(text)?.[1]), rows.filter(row => row[2] === status).length, status);
console.log("Component crosswalk: 137 rows, totals and files checked.");
