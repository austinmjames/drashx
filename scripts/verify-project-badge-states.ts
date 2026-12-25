import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Both makers use the one shared builder, so saving behaves the same in each.
for (const file of ["app/projects/[slug]/project-badge-settings.tsx", "app/profile/avatar-builder.tsx"]) assert.match(readFileSync(file, "utf8"), /<LookBuilder /u, file);
const builder = readFileSync("app/components/look-builder.tsx", "utf8");
assert.match(builder, /save=\{\{[^\n]*pending: saving, disabled: /u);
assert.match(builder, /disabled=\{saving\}/u);
assert.match(builder, /type="range"/u);
assert.match(readFileSync("app/globals.css", "utf8"), /\.dark[^{]*\{[^}]*--icon-dark-shade: 0%/u, "Backgrounds turn light in dark mode");
assert.doesNotMatch(readFileSync("app/projects/[slug]/project-badge-settings.tsx", "utf8"), /swatch: [^,]*`var\(/u, "Color dots use the real palette");
console.log("One builder for avatars and project icons PASS");
