import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const source = readFileSync("app/projects/[slug]/commentary/[book]/[chapter]/introductions/intro-panel.tsx", "utf8");
assert.match(source, /const arrowClass=actionButtonClass\("quiet", true\)/);
assert.match(source, /const menuItem="[^"]*disabled:cursor-wait disabled:opacity-50"/);
// The options menu: one button drawn for each direction, one for the beginning or end, and Delete.
assert.match(source, /\[-1,"up",ArrowUp,first\],\[1,"down",ArrowDown,last\]/);
assert.equal((source.match(/<button[^>]*disabled=\{pending\}[^>]*>/g) ?? []).length, 3);
assert.doesNotMatch(source, /aria-busy=\{pending/);
// Only the article being moved or deleted is busy.
assert.match(source, /<ArticleRow key=\{item\.id\} item=\{item\} busy=\{operation\?\.id===item\.id\}/);
assert.match(source, /<li aria-busy=\{busy\|\|undefined\}/);
assert.match(source, /role="status"[^>]*>\{operation.kind==="delete"\?"Deleting article…":"Saving article order…"/);
assert.equal((source.match(/finally\{running.current=false;setOperation\(null\);\}/g)??[]).length,2);
console.log("intro panel scoped busy and disabled checks passed");
