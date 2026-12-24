// Claude (#159): synthetic checks for the outline editor moves and server markup.
import { renderToStaticMarkup } from "react-dom/server";
import { OutlineEditor } from "../app/components/outline-editor";
import { applyOutlineAction, type OutlineAction } from "../lib/outline-actions";
import { buildOutline, MAX_OUTLINE_DEPTH } from "../lib/outline-tree";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const n = (id: string, parentId: string | null, sortOrder: number) => ({ id, parentId, sortOrder, title: `Section ${id}` });
// a(a1,a2) b c(c1)
const base = [n("a", null, 0), n("a1", "a", 0), n("a2", "a", 1), n("b", null, 1), n("c", null, 2), n("c1", "c", 0)];
const shape = (nodes: typeof base) => buildOutline(nodes).flat.map(p => `${"-".repeat(p.depth)}${p.node.id}`).join(" ");
const run = (id: string, action: OutlineAction, nodes = base) => { const next = applyOutlineAction(nodes, id, action); return next ? shape(next) : null; };
const frozen = JSON.stringify(base);
assert(shape(base) === "a -a1 -a2 b c -c1", "fixture");

assert(run("b", "up") === "b a -a1 -a2 c -c1" && run("b", "down") === "a -a1 -a2 c -c1 b", "up and down");
assert(run("a", "up") === null && run("c", "down") === null && run("a1", "up") === null && run("a2", "down") === null, "ends of a group");
assert(run("b", "demote") === "a -a1 -a2 -b c -c1", "demote becomes last child of the previous sibling");
assert(run("c", "demote") === "a -a1 -a2 b -c --c1", "demote carries the subtree");
assert(run("a", "demote") === null && run("a1", "demote") === null, "first sibling cannot be demoted");
assert(run("a1", "promote") === "a -a2 a1 b c -c1", "promote lands right after the old parent");
assert(run("c1", "promote") === "a -a1 -a2 b c c1" && run("b", "promote") === null, "promote at the ends");
assert(run("zzz", "up") === null, "unknown node");
assert(JSON.stringify(base) === frozen, "input is never changed");
const moved = applyOutlineAction(base, "b", "up")!;
assert(moved.map(x => x.id).sort().join() === base.map(x => x.id).sort().join() && moved.every(x => x.title === `Section ${x.id}`), "ids and labels kept");

for (const bad of [[...base, n("o", "gone", 0)], [...base, n("x", "y", 0), n("y", "x", 0)], [...base, n("a", null, 9)]])
  for (const action of ["up", "down", "promote", "demote"] as const) assert(applyOutlineAction(bad, "b", action) === null, "broken outline cannot move");

// A chain that already reaches the depth limit cannot be pushed one level further.
const chain = Array.from({ length: MAX_OUTLINE_DEPTH - 1 }, (_, i) => n(`d${i}`, i ? `d${i - 1}` : null, i ? 0 : 1));
const deep = [n("s", null, 0), ...chain];
assert(buildOutline(deep).ok && applyOutlineAction(deep, "d0", "demote")!.length === deep.length, "demote up to the limit");
const full = [...deep, n("leaf", `d${MAX_OUTLINE_DEPTH - 2}`, 0)];
assert(buildOutline(full).ok && applyOutlineAction(full, "d0", "demote") === null, "demote past the limit is refused");

const noop = () => {};
const html = renderToStaticMarkup(<OutlineEditor value={base} onChange={noop} onCancel={noop} />);
assert(html.split('aria-expanded="true"').length === 3 && html.includes('dir="auto"') && html.includes("Select a section"), "tree markup");
assert(html.split('aria-disabled="true"').length === 6, "nothing selected, every move and undo off");
assert(!html.includes('role="alert"'), "sound outline has no warning");
assert(renderToStaticMarkup(<OutlineEditor value={[...base, n("o", "gone", 0)]} onChange={noop} onCancel={noop} />).includes("1 of 7 entries are not shown"), "broken outline is reported");
assert(renderToStaticMarkup(<OutlineEditor value={[]} onChange={noop} onCancel={noop} />).includes("No sections yet."), "empty state");
console.log("outline editor checks passed");
