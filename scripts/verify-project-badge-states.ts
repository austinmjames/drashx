import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Both makers use the one shared builder, so saving behaves the same in each.
for (const file of ["app/projects/[slug]/project-badge-settings.tsx", "app/profile/avatar-builder.tsx"]) assert.match(readFileSync(file, "utf8"), /<LookBuilder /u, file);
const builder = readFileSync("app/components/look-builder.tsx", "utf8");
assert.match(builder, /save=\{\{[^\n]*pending: saving, disabled: /u);
assert.match(builder, /disabled=\{saving\}/u);
assert.match(builder, /type="range"/u);
assert.doesNotMatch(readFileSync("app/projects/[slug]/project-badge-settings.tsx", "utf8"), /swatch|"color"/u, "Project icons have no colors");
console.log("One builder for avatars and project icons PASS");
