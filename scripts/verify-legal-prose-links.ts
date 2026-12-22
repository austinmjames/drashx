import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("app/components/legal-prose.tsx", "utf8");
assert.match(source, /target="_blank"/, "external link should open in a new tab");
assert.match(
  source,
  /rel="noopener noreferrer"/,
  "external target=_blank link should include both noopener and noreferrer",
);
assert.doesNotMatch(
  source,
  /rel="noreferrer"\s+target="_blank"/,
  "external link should not omit noopener",
);
console.log("legal-prose external link rel checks passed");
