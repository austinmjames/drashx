import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { Bold } from "lucide-react";
import { renderToStaticMarkup } from "react-dom/server";
import { EditorFooter, EditorToolbar } from "../app/components/editor-chrome";

const bar = renderToStaticMarkup(<EditorToolbar tools={[{ label: "Bold", icon: Bold, active: true, toggle: () => {} }]} />);
assert.match(bar, /role="group" aria-label="Formatting controls"/);
assert.match(bar, /<button type="button" aria-label="Bold" title="Bold" aria-pressed="true"/);
assert.ok(bar.includes("size-11") && bar.includes("overflow-x-auto") && !bar.includes("flex-wrap"), "44px tools in one row that scrolls");

const foot = renderToStaticMarkup(<EditorFooter options={{ label: "Editor options", open: false, controls: "o", onToggle: () => {} }} cancel={{ onClick: () => {} }} save={{ label: "Save commentary", pending: false }}>4 words</EditorFooter>);
const names = [...foot.matchAll(/aria-label="([^"]+)"/gu)].map(match => match[1]);
assert.deepEqual(names, ["Editor options", "Cancel", "Save commentary"], "options first, save last");
assert.match(foot, /aria-expanded="false" aria-controls="o"/);

// Every rich text editor uses the shared card, toolbar and footer.
let editors = 0;
for (const file of readdirSync("app", { recursive: true, encoding: "utf8" }).filter(name => name.endsWith(".tsx"))) {
  const source = readFileSync(`app/${file}`, "utf8");
  if (!/\buseEditor\(/u.test(source)) continue;
  editors++;
  for (const part of ["<EditorToolbar", "<EditorFooter", "editorCardClass", "data-editor-text"]) assert.ok(source.includes(part), `${file} uses ${part}`);
  assert.ok(!source.includes('aria-label="Formatting controls"'), `${file} has no toolbar of its own`);
}
assert.ok(editors >= 3);
console.log(`Editors: ${editors} rich text editors share one card, one row of tools and one row of actions.`);
