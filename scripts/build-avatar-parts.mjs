// Turns the avatar artwork (design/avatar-parts.svg) into data/avatar-parts.json. Run it after changing the artwork:
//   node scripts/build-avatar-parts.mjs
// With --check it only says whether the two still match.
import { readFileSync, writeFileSync } from "node:fs";

const source = readFileSync(new URL("../design/avatar-parts.svg", import.meta.url), "utf8");
const target = new URL("../data/avatar-parts.json", import.meta.url);
if (/<(?:script|foreignObject|image|style|animate|set|a|use)\b|\son\w+=|href=|url\((?!#)/iu.test(source)) throw new Error("The artwork may hold shapes only.");
const tidy = text => text.replace(/<!--[\s\S]*?-->/gu, "").replace(/>\s+</gu, "><").replace(/\s+/gu, " ").trim();
const defs = tidy(source.slice(source.indexOf("<defs>") + 6, source.indexOf("</defs>")));
const parts = [];
// A part is a named group that carries `display`; groups inside a part have neither.
for (const open of source.matchAll(/<g id="([\w-]+)" display="\w+">/gu)) {
  let depth = 1, at = open.index + open[0].length;
  const start = at;
  while (depth) {
    const next = /<(\/?)g\b[^>]*?(\/?)>/gu;
    next.lastIndex = at;
    const tag = next.exec(source);
    if (!tag) throw new Error(`Unclosed part ${open[1]}`);
    depth += tag[1] ? -1 : tag[2] ? 0 : 1;
    at = next.lastIndex;
    if (!depth) parts.push([open[1], tidy(source.slice(start, tag.index))]);
  }
}
const out = `${JSON.stringify({ defs, parts: Object.fromEntries(parts) })}\n`;
if (process.argv.includes("--check")) {
  if (readFileSync(target, "utf8") !== out) throw new Error("data/avatar-parts.json is out of date. Run: node scripts/build-avatar-parts.mjs");
} else writeFileSync(target, out);
console.log(`${parts.length} avatar parts, ${Math.round(out.length / 1024)} kB.`);
