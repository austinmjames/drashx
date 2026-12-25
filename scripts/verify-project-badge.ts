import assert from "node:assert/strict";
import { automaticProjectBadge, badgeFills, badgeInks, badgeShapes, badgeSymbols, parseBadgeGlyph, parseProjectBadge, shuffleBadge } from "../lib/project-badge";
import { artInk, artWhite, hues } from "../lib/site-palette";

const badge = { shape: "square", fill: "blue", ink: "soft", symbol: "feather", letter: null } as const;
for (const shape of badgeShapes) for (const fill of badgeFills) for (const ink of badgeInks) assert.deepEqual(parseProjectBadge({ ...badge, shape, fill, ink }), { ...badge, shape, fill, ink });
for (const symbol of badgeSymbols) {
  assert(parseProjectBadge({ ...badge, symbol, letter: symbol === "letter" ? "A" : null }), symbol);
  assert.match(symbol, /^[a-z0-9-]{1,32}$/u, "The database takes symbols of this form");
}
assert.equal(automaticProjectBadge("Numash").letter, "N");
assert.equal(automaticProjectBadge("שָׁלוֹם").letter, "שָׁ");
assert.equal(automaticProjectBadge("…").letter, null);
assert(new Set(["Numash", "Torah notes", "Psalms", "Reading Mark", "שמות"].map(name => automaticProjectBadge(name).fill)).size > 2, "Projects differ before anyone chooses");
for (const glyph of ["שָׁ", "α", "7", "★", "🔥", "👩‍🔬", "🇮🇱", "é", "&"]) assert.equal(parseBadgeGlyph(glyph), glyph.normalize("NFC"));
for (const invalid of ["AB", "a b", "<", ">", "\u202eA", "\u0001", "👩👨", "\u0301"]) assert.equal(parseBadgeGlyph(invalid), null);
assert.equal(parseProjectBadge({ ...badge, symbol: "letter", letter: " ש " })?.letter, "ש");
assert.equal(parseProjectBadge({ ...badge, symbol: "letter", letter: "AB" }), null);
assert.equal(parseProjectBadge({ ...badge, fill: "#ffffff" }), null);
assert.equal(parseProjectBadge({ shape: "folder", fill: "teal", symbol: "leaf", ink: "forest", letter: null }), null, "Old icons show the default");
assert.equal(parseProjectBadge({ ...badge, symbol: "flame", letter: "A" })?.letter, null);
for (let i = 0; i < 300; i++) { const next = shuffleBadge({ ...badge, symbol: "letter", letter: "ש" }); assert.deepEqual(parseProjectBadge(next), next); if (next.symbol === "letter") assert.equal(next.letter, "ש"); }

const light = (hex: string) => [1, 3, 5].reduce((sum, at, index) => { const c = Number.parseInt(hex.slice(at, at + 2), 16) / 255; return sum + (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4) * [.2126, .7152, .0722][index]; }, 0);
const contrast = (a: string, b: string) => { const x = light(a), y = light(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
for (const [name, [soft, solid]] of Object.entries(hues)) {
  assert(contrast(soft, artInk) >= 4.5, `${name}: dark symbol on the light color`);
  assert(contrast(solid, artWhite) >= 3, `${name}: white symbol on the dark color, ${contrast(solid, artWhite)}`);
}
console.log("Project icons: every choice, automatic icons, one-character letters, shuffling and contrast PASS");
