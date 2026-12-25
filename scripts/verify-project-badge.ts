import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ProjectBadge } from "../app/components/project-badge";
import { automaticProjectBadge, badgeAccents, badgeFills, badgeFrames, badgeShapes, badgeSymbols, parseBadgeGlyph, parseProjectBadge, shuffleBadge } from "../lib/project-badge";

const badge = { shape: "square", frame: "none", accent: "none", fill: "none", symbol: "quill-feather", letter: null } as const;
for (const fill of badgeFills) assert.deepEqual(parseProjectBadge({ ...badge, fill }), { ...badge, fill });
for (const shape of badgeShapes) assert.deepEqual(parseProjectBadge({ ...badge, shape }), { ...badge, shape });
for (const frame of badgeFrames) for (const accent of badgeAccents) assert.deepEqual(parseProjectBadge({ ...badge, frame, accent }), { ...badge, frame, accent });
assert.equal(new Set(badgeSymbols).size, badgeSymbols.length, "Every symbol has its own name");
for (const name of [...badgeShapes, ...badgeFrames, ...badgeAccents]) assert.match(name, /^[a-z0-9-]{1,32}$/u, "The database takes names of this form");
for (const symbol of badgeSymbols) {
  assert(parseProjectBadge({ ...badge, symbol, letter: symbol === "letter" ? "A" : null }), symbol);
  assert.match(symbol, /^[a-z0-9-]{1,32}$/u, "The database takes symbols of this form");
}
assert.equal(automaticProjectBadge("Numash").letter, "N");
assert.equal(automaticProjectBadge("שָׁלוֹם").letter, "שָׁ");
assert.equal(automaticProjectBadge("…").letter, null);
for (const glyph of ["שָׁ", "α", "7", "★", "🔥", "👩‍🔬", "🇮🇱", "é", "&"]) assert.equal(parseBadgeGlyph(glyph), glyph.normalize("NFC"));
for (const invalid of ["AB", "a b", "<", ">", "\u202eA", "\u0001", "👩👨", "\u0301"]) assert.equal(parseBadgeGlyph(invalid), null);
assert.equal(parseProjectBadge({ ...badge, symbol: "letter", letter: " ש " })?.letter, "ש");
assert.equal(parseProjectBadge({ ...badge, symbol: "letter", letter: "AB" }), null);
assert.equal(parseProjectBadge({ ...badge, fill: "teal" }), null);
assert.equal(parseProjectBadge({ shape: "folder", fill: "teal", symbol: "leaf", ink: "forest", letter: null }), null, "Old icons show the default");
assert.equal(parseProjectBadge({ ...badge, symbol: "eternal-flame", letter: "A" })?.letter, null);
for (let i = 0; i < 300; i++) { const next = shuffleBadge({ ...badge, symbol: "letter", letter: "ש" }); assert.deepEqual(parseProjectBadge(next), next); if (next.symbol === "letter") assert.equal(next.letter, "ש"); }

console.log("Project icons: every choice, automatic icons, one-character letters, and shuffling PASS");

// Every compact context must keep the saved art, even when there is no shape
// or symbol to fall back on (#665). The thumbnail can weight strokes/dots
// differently, but it cannot omit geometry or recalculate the letter fit.
const artwork = (html: string) => html.match(/<(?:path|line|circle|rect|ellipse|polygon|polyline)\b/g) ?? [];
const sizes = ["normal", "switcher", "header", "preview", "fill"] as const;
const render = (style: Parameters<typeof ProjectBadge>[0]["badge"], size: typeof sizes[number]) => renderToStaticMarkup(createElement(ProjectBadge, {slug:"fixture", name:"Numash", badge:style, size}));
for (const frame of badgeFrames) for (const accent of badgeAccents) {
  if (frame === "none" && accent === "none") continue;
  for (const symbol of ["none", "letter"] as const) {
    const style = {shape:"none", frame, accent, symbol, fill:"none", letter:symbol === "letter" ? "N" : null} as const;
    const preview = render(style, "preview");
    assert(artwork(preview).length > 0);
    const fit = preview.match(/font-size:[^;" ]+/)?.[0];
    for (const size of sizes) {
      const markup = render(style, size);
      assert.deepEqual(artwork(markup), artwork(preview), `${frame}/${accent}/${size}: artwork lost`);
      assert.equal(markup.match(/font-size:[^;" ]+/)?.[0], fit, `${frame}/${accent}/${size}: letter fit changed`);
      assert.match(markup, /aria-hidden="true"/);
    }
  }
}
for (const size of sizes) {
  const auto = render(null, size);
  assert.match(auto, /data-automatic-badge="true"/);
  assert.match(auto, />N<\/bdi>/);
  const solid = render({...badge, fill:"solid", frame:"double-border", accent:"dots"}, size);
  assert.match(solid, /fill="var\(--bg-inverted\)"/);
  assert.equal(artwork(solid).length, artwork(render({...badge, fill:"solid", frame:"double-border", accent:"dots"}, "preview")).length);
}
console.log("Project badge normal, switcher, header, preview and fill retain every saved frame/accent and letter fit PASS");
