import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { Segmented } from "../app/components/segmented";

const html = renderToStaticMarkup(<Segmented label="Languages" value="original" onChange={() => {}} options={[{ value: "both", label: "Both" }, { value: "original", label: "Hebrew" }, { value: "translation", label: "English" }]} />);
const buttons = html.match(/<button[^>]*>/gu) ?? [], id = /<span id="([^"]+)"/u.exec(html)?.[1];
assert.equal(buttons.length, 3);
assert.deepEqual(buttons.map(button => /aria-pressed="(\w+)"/u.exec(button)?.[1]), ["false", "true", "false"]);
assert.ok(id && html.includes(`role="group" aria-labelledby="${id}"`), "the group is named by its label");
assert.ok(buttons.every(button => button.includes("min-h-11") && button.includes('type="button"')), "44px targets that never submit a form");
assert.ok(html.includes("grid-flow-col") && !html.includes("flex-wrap"), "one row");
console.log("Segmented control: one named row, one pressed choice, 44px targets.");
