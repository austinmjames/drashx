import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync("app/globals.css", "utf8");
const pairs = [
  ["--md-sys-color-on-primary", "--md-sys-color-primary"],
  ["--md-sys-color-on-primary-container", "--md-sys-color-primary-container"],
  ["--md-sys-color-on-secondary-container", "--md-sys-color-secondary-container"],
  ["--text-primary", "--bg-canvas"],
  ["--text-secondary-elevated", "--bg-surface-elevated"],
  ["--text-word-affix", "--md-sys-color-dialog-surface"],
  ["--text-primary", "--md-sys-color-dialog-surface"],
] as const;
const rgb = (hex: string) => hex.slice(1).match(/../g)!.map(value => parseInt(value, 16));
const linear = (value: number) => {
  const channel = value / 255;
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
};
function luminance(hex: string) {
  const [red, green, blue] = rgb(hex).map(linear);
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}
for (const theme of [":root", ".dark"]) {
  const block = css.split(`${theme} {`)[1]?.split("\n}")[0];
  assert.ok(block, `${theme} is missing`);
  const roles = new Map([...block.matchAll(/(--[-\w]+): (#[\da-f]{6});/gi)].map(match => [match[1], match[2]]));
  function role(name: string) {
    const value = roles.get(name);
    assert.ok(value, `${theme} lacks ${name}`);
    return value;
  }
  for (const [text, surface] of pairs) {
    const values = [luminance(role(text)), luminance(role(surface))].sort((a,b)=>b-a);
    assert.ok((values[0]+0.05)/(values[1]+0.05)>=4.5,`${theme}: ${text} must contrast with ${surface}`);
  }
  const affix = rgb(role("--text-word-affix"));
  assert.ok(Math.max(...affix) - Math.min(...affix) <= 10, `${theme}: affixes must stay neutral gray`);
  const tones = [luminance(role("--text-word-affix")), luminance(role("--text-primary"))].sort((a,b)=>b-a);
  assert.ok((tones[0]+0.05)/(tones[1]+0.05)>=2.2,`${theme}: affixes must be visibly distinct from stems`);
  const channels = rgb(role("--highlight-selection"));
  assert.ok(Math.max(...channels) - Math.min(...channels) <= 8,`${theme}: verse selection must stay neutral`);
}
console.log("Material 3 paired text contrast and neutral verse selection passed.");
