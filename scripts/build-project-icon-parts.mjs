// Turns the project icon artwork (design/project-icon-parts.svg) into data/project-icon-parts.json. Run it after changing the artwork:
//   node scripts/build-project-icon-parts.mjs
// With --check it only says whether the two still match.
import { readFileSync, writeFileSync } from "node:fs";

const source = readFileSync(new URL("../design/project-icon-parts.svg", import.meta.url), "utf8");
const target = new URL("../data/project-icon-parts.json", import.meta.url);
if (/<(?:script|foreignObject|image|animate|set|a|use|text)\b|\son\w+=|href=|url\(/iu.test(source)) throw new Error("The artwork may hold shapes only.");
/** Letters are typed instead, so every alphabet works. A check mark or a padlock would claim something about the project. */
const left = /^(?:ltr-|bg-none$|ex-front-(?:verified-check|lock)-badge$)/u;
const widths = { "stroke-frame": 5, "stroke-base": 4, "stroke-detail": 3, "stroke-fine": 2.5, dot: 0 };
const kinds = { bg: "shapes", "ex-back": "frames", fg: "study", sym: "faith", "ex-front": "accents" };
/** Shorter names for the ones people would not recognize as written. */
const names = {
  "rosette-8-point": "rosette", "pill-badge": "pill", "pointed-gothic-arch": "gothic-arch", "moorish-horseshoe-arch": "horseshoe-arch", "scroll-frame": "scroll",
  "inner-dotted-ring": "dotted-ring", "inner-dashed-ring": "dashed-ring", "subtle-sunburst-rays": "rays", "olive-wreath-arc": "olive-wreath", "laurel-arc": "laurel", "double-border-frame": "double-border",
  "globe-meridians": "globe", "speech-commentary-bubble": "commentary", "timeline-nodes": "timeline", "lexicon-card": "folder", "library-columns": "library", "audio-waveform": "sound-wave", "lantern-lamp": "lantern",
  "menorah-7": "menorah", "chai-emblem": "chai", "rub-el-hizb-8-star": "rub-el-hizb", "mihrab-lantern-motif": "mihrab", "lds-temple-spire": "temple-spires", "lds-beehive": "beehive", "angel-trumpet": "trumpet",
  "sparkle-4pt": "sparkle", "key-accent": "small-key", "horizontal-flourish": "flourish", "tiny-dot-crown": "dots", "bookmark-tag": "small-bookmark", "magnifying-accent": "small-magnifier",
};
const parts = { shapes: {}, frames: {}, study: {}, faith: {}, accents: {} };
let count = 0;
for (const [, id, body] of source.matchAll(/<g id="((?:bg|ex|fg|sym|ltr)-[\w-]+)"[^>]*>([\s\S]*?)<\/g>/gu)) {
  if (left.test(id)) continue;
  const [, kind, drawn] = /^(ex-back|ex-front|bg|fg|sym)-(.+)$/u.exec(id), name = names[drawn] ?? drawn;
  parts[kinds[kind]][name] = [...body.matchAll(/<(path|circle|ellipse|line|rect|polygon)\s([^>]*?)\/>/gu)].map(([, tag, text]) => {
    const { class: line, ...attributes } = Object.fromEntries([...text.matchAll(/([\w-]+)="([^"]*)"/gu)].map(([, key, value]) => [key === "stroke-dasharray" ? "strokeDasharray" : key, value]));
    if (!(line in widths)) throw new Error(`${id}: unknown line ${line}`);
    return [tag, widths[line], attributes];
  });
  if (!parts[kinds[kind]][name].length) throw new Error(`${id} is empty`);
  count++;
}
const out = `${JSON.stringify(parts)}\n`;
if (process.argv.includes("--check")) {
  if (readFileSync(target, "utf8") !== out) throw new Error("data/project-icon-parts.json is out of date. Run: node scripts/build-project-icon-parts.mjs");
} else writeFileSync(target, out);
console.log(`${count} project icon parts, ${Math.round(out.length / 1024)} kB.`);
