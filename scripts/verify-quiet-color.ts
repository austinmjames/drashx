import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

// Blue text is a link, and a link is underlined. Everything else is neutral (#332).
// The avatar and project icon builders are being replaced, so they are not checked here.
const replaced = /gemini|project-icon\/|custom-avatar|preset-avatar|project-badge-settings/u;
for (const file of readdirSync("app", { recursive: true, encoding: "utf8" }).filter(name => /\.tsx?$/u.test(name) && !replaced.test(name))) {
  for (const [text] of readFileSync(`app/${file}`, "utf8").matchAll(/"[^"\n]*"|'[^'\n]*'|`[^`]*`/gu)) {
    if (/(?<![:\w-])text-md-primary\b/u.test(text)) assert.match(text, /(?<![\w:-])underline(?![\w-])/u, `${file}: blue text without an underline`);
    assert.ok(!(/bg-inverted/u.test(text) && /text-md-on-primary/u.test(text)), `${file}: an inverted fill takes text-fg-inverted`);
    assert.ok(!/rounded-full bg-md-primary px-/u.test(text), `${file}: counts are neutral`);
  }
}
console.log("Color: blue text is always an underlined link.");
