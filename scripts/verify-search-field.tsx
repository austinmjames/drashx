import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { SearchField, searchPillClass } from "../app/components/search-field";

const form = renderToStaticMarkup(<SearchField name="q" label="Find a topic" />);
assert.match(form, /type="search" aria-label="Find a topic" placeholder="Find a topic"/);
assert.match(form, /<button type="submit" aria-label="Search"/);
assert.ok(form.includes(searchPillClass));
assert.ok(!renderToStaticMarkup(<SearchField live label="Find a book" value="" onChange={() => {}} />).includes("<button"), "a live search has nothing to press");
assert.match(renderToStaticMarkup(<SearchField label="Find" pending />), /aria-busy="true"/);

// Nobody draws another search box, and maps have no zoom, move or region buttons.
for (const file of readdirSync("app", { recursive: true, encoding: "utf8" }).filter(name => name.endsWith(".tsx"))) {
  const source = readFileSync(`app/${file}`, "utf8");
  if (file !== "components/search-field.tsx") assert.ok(!/type="search"/u.test(source), `${file} uses SearchField`);
  assert.ok(!/label="(Zoom in|Zoom out|Pan (left|right|up|down))"|WorldMapControls/u.test(source), `${file} has no map buttons`);
}
console.log("Search: one search box everywhere, and maps move by dragging, scrolling, pinching or keys.");
