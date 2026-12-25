import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { IconAction } from "../app/components/icon-action";

const ready = renderToStaticMarkup(<IconAction action="save" label="Save map" />);
assert.ok(ready.includes('aria-label="Save map"') && ready.includes('title="Save map"') && ready.includes("lucide-check") && ready.includes("size-11") && ready.includes('type="submit"'));
assert.ok(!/>Save/u.test(ready), "icon only");
const busy = renderToStaticMarkup(<IconAction action="save" label="Save map" pending />);
assert.ok(busy.includes('aria-busy="true"') && busy.includes('aria-disabled="true"') && busy.includes('aria-label="Saving…"') && !/ disabled(=|\s|>)/u.test(busy), "a working button keeps keyboard focus");
assert.ok(/<span role="status" class="sr-only">Saving…<\/span>/u.test(busy), "the wait is announced");
const search = renderToStaticMarkup(<IconAction action="search" label="Search" pending pendingLabel="Searching…" keepEnabled />);
assert.ok(search.includes('aria-label="Search"') && !search.includes('aria-disabled="true"'), "a search can be refined while it runs");
assert.ok(renderToStaticMarkup(<IconAction action="send" label="Send" />).includes("rtl:rotate-180"), "the arrow follows the reading direction");

// One look for each familiar action: no disk icon, no paper plane, no blue "Save" with words.
for (const path of readdirSync("app", { recursive: true, encoding: "utf8" }).filter(name => name.endsWith(".tsx"))) {
  const source = readFileSync(`app/${path}`, "utf8"), icons = [...source.matchAll(/import\s*\{([^}]*)\}\s*from\s*["']lucide-react["']/gu)].map(match => match[1]).join(",");
  assert.ok(!/\b(Save|Send|SendHorizontal)\b/u.test(icons), `${path}: use IconAction or semanticIcons.save / .send`);
}
console.log("Icon actions: named, announced, focus kept while working, one icon for each action.");
