import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { Segmented } from "../app/components/segmented";
import { segmentClass, segmentTrackClass } from "../app/components/segment-class";

const html = renderToStaticMarkup(<Segmented label="Languages" value="original" onChange={() => {}} options={[{ value: "both", label: "Both" }, { value: "original", label: "Hebrew" }, { value: "translation", label: "English" }]} />);
const buttons = html.match(/<button[^>]*>/gu) ?? [], id = /<span id="([^"]+)"/u.exec(html)?.[1];
assert.equal(buttons.length, 3);
assert.deepEqual(buttons.map(button => /aria-pressed="(\w+)"/u.exec(button)?.[1]), ["false", "true", "false"]);
assert.ok(id && html.includes(`role="group" aria-labelledby="${id}"`), "the group is named by its label");
assert.ok(buttons.every(button => button.includes("min-h-11") && button.includes('type="button"')), "44px targets that never submit a form");
assert.ok(html.includes("grid-flow-col") && !html.includes("flex-wrap"), "one row");
for (const state of ["aria-pressed", "aria-selected", "aria-[current=page]", "peer-checked"]) assert.ok(segmentClass.split(" ").includes(`${state}:before:bg-fg-primary/15`), `${state} shows the chosen pill`);
assert.ok(segmentTrackClass.includes("before:rounded-full") && !/(?:^|[\s:])(?:border|shadow)(?:\s|$)/u.test(segmentTrackClass.replace("forced-colors:before:border", "")), "one pill track without an outline");
// A row of choices uses the shared track, never its own.
for (const file of readdirSync("app", { recursive: true, encoding: "utf8" }).filter(name => name.endsWith(".tsx"))) {
  const source = readFileSync(`app/${file}`, "utf8");
  for (const row of source.matchAll(/<(?:div|nav)\b[^>]*>/gu)) {
    const marksChoice = /aria-(?:pressed|selected|current)=/u.test(source.slice(row.index, row.index + 700));
    if (!marksChoice || !/role="(?:group|tablist)"|^<nav/u.test(row[0]) || row[0].includes("Formatting controls")) continue;
    assert.doesNotMatch(row[0], /rounded-(?:full|xl|2xl)[^"`]*\bbg-[\w-]+[^"`]*\bp-1\b/u, `${file} uses segmentTrackClass`);
  }
}
console.log("Segmented control: one named row, one pressed choice, 44px targets.");
