import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { ExpandCollapse } from "../app/components/expand-collapse";
import { SwitchTrack } from "../app/components/switch";

const draw = (side: "start" | "end" | "below", expanded: boolean) => renderToStaticMarkup(<ExpandCollapse name="sidebar" side={side} controls="rail" expanded={expanded} onToggle={() => {}} />);
const arrow = (html: string) => /lucide-chevron-(\w+)/u.exec(html)?.[1];
// The arrow points where the region will go; Hebrew mirrors it.
assert.deepEqual([arrow(draw("start", true)), arrow(draw("start", false)), arrow(draw("end", true)), arrow(draw("end", false))], ["left", "right", "right", "left"]);
assert.ok(draw("start", true).includes("rtl:rotate-180") && !draw("below", true).includes("rtl:rotate-180"));
for (const [expanded, label] of [[true, "Collapse sidebar"], [false, "Expand sidebar"]] as const) {
  const html = draw("end", expanded);
  assert.ok(html.includes(`aria-label="${label}"`) && html.includes(`aria-expanded="${expanded}"`) && html.includes('aria-controls="rail"'), label);
  assert.ok(html.includes("size-11") && html.includes("size-6") && html.includes('type="button"'), "a small face in a 44px target");
}
const edge = renderToStaticMarkup(<ExpandCollapse name="sidebar" side="start" placement="edge" controls="rail" expanded={false} onToggle={() => {}} />);
assert.ok(edge.includes("end-0 translate-x-1/2 rtl:-translate-x-1/2"), "centered on the border in both directions");
assert.ok(!renderToStaticMarkup(<SwitchTrack checked />).includes("md-primary"), "an on switch is neutral");

// Chosen, checked and current states are gray in every theme; blue is for the main action, links and focus.
const css = readFileSync("app/globals.css", "utf8");
const rgb = (hex: string) => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));
const light = (hex: string) => { const [r, g, b] = rgb(hex).map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
const blocks = [":root {", ".dark {", ':root[data-theme="sepia"] {'].map(start => css.slice(css.indexOf(`\n${start}`)).split("\n}")[0]);
const base = blocks[0];
for (const block of blocks) {
  const get = (name: string) => (new RegExp(`--${name}: (#[0-9a-f]{6})`, "u").exec(block) ?? new RegExp(`--${name}: (#[0-9a-f]{6})`, "u").exec(base))![1];
  const fill = get("md-sys-color-secondary-container");
  const [r, , b] = rgb(fill);
  assert.ok(b - r <= 16, `${fill} is not blue`);
  assert.ok(contrast(fill, get("md-sys-color-on-secondary-container")) >= 7, `text on ${fill}`);
  assert.ok(contrast(fill, get("text-secondary")) >= 4.5, `secondary text on ${fill}`);
  for (const name of ["status-confirm", "md-sys-color-primary"]) assert.ok(contrast(fill, get(name)) >= 3, `${name} icons on ${fill}`);
  assert.ok(contrast(get("bg-inverted"), get("bg-surface")) >= 3 && contrast(get("text-inverted"), get("bg-inverted")) >= 4.5, "switch");
}
console.log("Expand and collapse: one control, correct arrows in both directions. Chosen states are gray in all themes.");
assert.match(readFileSync("app/components/expand-collapse.tsx", "utf8"), /focus-visible:outline-none \$\{/u, "a space keeps the class visible to Tailwind; without it the browser draws a second ring");
