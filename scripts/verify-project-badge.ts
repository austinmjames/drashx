import assert from "node:assert/strict";
import fs from "node:fs";
import { badgeDraftDefault, badgeFills, badgeInks, parseProjectBadge } from "../lib/project-badge";

assert.deepEqual(parseProjectBadge(badgeDraftDefault), badgeDraftDefault);
assert.equal(parseProjectBadge({ ...badgeDraftDefault, symbol: "letter", letter: " ש " })?.letter, "ש");
assert.equal(parseProjectBadge({ ...badgeDraftDefault, symbol: "letter", letter: "AB" }), null);
assert.equal(parseProjectBadge({ ...badgeDraftDefault, symbol: "letter", letter: "🔥" }), null);
assert.equal(parseProjectBadge({ ...badgeDraftDefault, fill: "red" }), null);
assert.equal(parseProjectBadge({ ...badgeDraftDefault, symbol: "flame", letter: "A" })?.letter, null);
const css = fs.readFileSync("app/globals.css", "utf8");
function luminance(kind: string, name: string) {
  const hex = css.match(new RegExp(`data-badge-${kind}="${name}"\\] \\{ --badge-${kind}: #(\\w{6});`))?.[1];
  assert(hex, `Missing badge ${kind} ${name}`);
  return [0, 2, 4].reduce((value, offset, index) => {
    const srgb = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    const linear = srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
    return value + linear * [0.2126, 0.7152, 0.0722][index];
  }, 0);
}
for (const fill of badgeFills) for (const ink of badgeInks) {
  const values = [luminance("fill", fill), luminance("ink", ink)];
  assert((Math.max(...values) + 0.05) / (Math.min(...values) + 0.05) >= 4.5, `Low contrast: ${fill} + ${ink}`);
}
console.log("Project badge validation and all 25 color combinations passed.");
