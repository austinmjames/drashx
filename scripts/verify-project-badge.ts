import assert from "node:assert/strict";
import { artInk, artWhite, hues } from "../lib/site-palette";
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
assert.equal(parseProjectBadge({ ...badge, accent: "#ffffff" }), null);
assert.equal(parseProjectBadge({ shape: "folder", fill: "teal", symbol: "leaf", ink: "forest", letter: null }), null, "Old icons show the default");
assert.equal(parseProjectBadge({ ...badge, symbol: "eternal-flame", letter: "A" })?.letter, null);
for (let i = 0; i < 300; i++) { const next = shuffleBadge({ ...badge, symbol: "letter", letter: "ש" }); assert.deepEqual(parseProjectBadge(next), next); if (next.symbol === "letter") assert.equal(next.letter, "ש"); }

const light = (hex: string) => [1, 3, 5].reduce((sum, at, index) => { const c = Number.parseInt(hex.slice(at, at + 2), 16) / 255; return sum + (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4) * [.2126, .7152, .0722][index]; }, 0);
const contrast = (a: string, b: string) => { const x = light(a), y = light(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
for (const [name, [soft, solid]] of Object.entries(hues)) {
  assert(contrast(soft, artInk) >= 4.5, `${name}: dark lines on the light shade`);
  assert(contrast(solid, artWhite) >= 3, `${name}: light lines on the dark shade`);
}
console.log("Project icons: every choice, automatic icons, one-character letters, and shuffling PASS");
