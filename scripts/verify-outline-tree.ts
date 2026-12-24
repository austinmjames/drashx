// Claude (#159): synthetic fixture tests for the outline tree validator and reorder helper.
import { MAX_OUTLINE_DEPTH, MAX_OUTLINE_NODES, buildOutline, moveOutlineNode, type OutlineNode } from "../lib/outline-tree";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const j = (value: unknown) => JSON.stringify(value);
type N = OutlineNode & { title?: string };
const n = (id: string, parentId: string | null, sortOrder: number, title?: string): N => ({ id, parentId, sortOrder, ...(title ? { title } : {}) });
const order = (nodes: N[], options?: { orphans?: "exclude" | "promote" }) => buildOutline(nodes, options).flat.map(p => p.node.id).join();
const codes = (nodes: unknown[]) => buildOutline(nodes as N[]).issues.map(i => i.code + (i.id ? `:${i.id}` : "")).join();

// A sound outline: reading order is depth-first with siblings by sortOrder.
const tree = [n("b", null, 2), n("a", null, 1), n("a2", "a", 2), n("a1", "a", 1), n("a1x", "a1", 1), n("b1", "b", 1)];
const built = buildOutline(tree);
assert(built.ok && !built.issues.length && !built.cycles.length && !built.excluded.length, "sound outline has no issues");
assert(built.flat.map(p => p.node.id).join() === "a,a1,a1x,a2,b,b1", "depth-first reading order");
assert(j(built.flat.map(p => p.depth)) === j([0, 1, 2, 1, 0, 1]), "depths");
assert(j(built.roots.map(r => r.node.id)) === j(["a", "b"]) && j(built.roots[0].children.map(c => c.node.id)) === j(["a1", "a2"]) && built.roots[0].children[0].children[0].node.id === "a1x", "nested tree matches the flat order");
assert(order([...tree].reverse()) === order(tree) && j(buildOutline(tree)) === j(buildOutline(tree)), "input order never changes the result; deterministic");

// Section ordering: sortOrder first, id breaks ties, gaps are fine.
assert(order([n("z", null, 1), n("m", null, 5), n("a", null, 9), n("q", null, 5)]) === "z,m,q,a", "sort by sortOrder then id");
assert(order([n("x", null, 1_000_000_000), n("y", null, 0)]) === "y,x" && !codes([n("x", null, 1_000_000_000)]), "gaps and the sortOrder limits are fine");
assert(codes([n("a", null, 1), n("b", null, 1), n("c", null, 1)]) === "duplicate-sort-order" && codes([n("a", null, 1), n("b", null, 1), n("c", "a", 1), n("d", "a", 1)]) === "duplicate-sort-order,duplicate-sort-order", "duplicate sortOrder reported once per sibling group");
assert(order([n("a", null, 1), n("b", null, 1)]) === "a,b", "duplicates still get a stable order");
for (const bad of [-1, 1.5, NaN, Infinity, 1_000_000_001, "1", null, undefined]) assert(codes([n("a", null, bad as number)]) === "invalid-node", `sortOrder ${String(bad)} is invalid`);

// Duplicate ids: first wins, repeats reported.
const dups = buildOutline([n("a", null, 1, "first"), n("a", null, 2, "second"), n("b", "a", 1)]);
assert(j(dups.issues) === j([{ code: "duplicate-id", id: "a" }]) && dups.flat.length === 2 && (dups.flat[0].node as N).title === "first", "duplicate ids keep the first");
assert(codes([n("a", null, 1), n("a", null, 1), n("a", null, 1)]) === "duplicate-id:a,duplicate-id:a", "each repeat reported");

// Invalid nodes.
assert(codes([null, 5, "x", [], {}, { id: "", parentId: null, sortOrder: 1 }, { id: "a", parentId: "", sortOrder: 1 }, { id: 5, parentId: null, sortOrder: 1 }]) === "invalid-node,invalid-node,invalid-node,invalid-node,invalid-node,invalid-node,invalid-node,invalid-node", "bad nodes");
assert(buildOutline([{ id: "a", sortOrder: 1 } as unknown as N]).flat.length === 1 && buildOutline("x" as unknown as N[]).flat.length === 0, "missing parentId means top level; non-list input is empty");
assert(codes([n("x".repeat(128), null, 1)]) === "" && codes([n("x".repeat(129), null, 1)]) === "invalid-node", "id length limit 128");

// Orphans: reported, left out by default, promoted only on request, subtree follows.
const orphans = [n("r", null, 1), n("o", "ghost", 2), n("o1", "o", 1), n("o2", "o1", 1), n("r1", "r", 1)];
const ex = buildOutline(orphans);
assert(j(ex.issues) === j([{ code: "orphan", id: "o", parentId: "ghost" }]) && ex.flat.map(p => p.node.id).join() === "r,r1" && j(ex.excluded) === j(["o", "o1", "o2"]), "orphan and its subtree excluded and listed");
const pr = buildOutline(orphans, { orphans: "promote" });
assert(pr.flat.map(p => p.node.id).join() === "r,r1,o,o1,o2" && !pr.excluded.length && j(pr.issues) === j([{ code: "orphan", id: "o", parentId: "ghost" }]) && j(pr.flat.map(p => p.depth)) === j([0, 1, 0, 1, 2]), "promoted orphan keeps its subtree and is still reported");
assert(order([n("o", "ghost", 5), n("p", null, 1), n("q", "ghost2", 3)], { orphans: "promote" }) === "p,q,o", "promoted orphans sort among top-level nodes by order then id");
assert(j(buildOutline(orphans, { orphans: "other" as unknown as "promote" }).excluded) === j(["o", "o1", "o2"]), "unknown policy means exclude");

// Cycles.
const loop = [n("a", "c", 1), n("b", "a", 1), n("c", "b", 1), n("ok", null, 1)];
const cyc = buildOutline(loop);
assert(j(cyc.cycles) === j([["a", "c", "b"]]) && j(cyc.excluded) === j(["a", "b", "c"]) && cyc.flat.map(p => p.node.id).join() === "ok" && !cyc.ok, "three-node cycle found in parent-link order from its smallest id, excluded");
assert(j(buildOutline([n("self", "self", 1)]).cycles) === j([["self"]]) && j(buildOutline([n("x", "y", 1), n("y", "x", 1)]).cycles) === j([["x", "y"]]), "self-parent and two-node cycles");
const under = buildOutline([n("a", "b", 1), n("b", "a", 1), n("c", "a", 1), n("d", "c", 1), n("root", null, 1)]);
assert(j(under.issues.map(i => `${i.code}:${i.id}`)) === j(["cycle:a", "cycle:b", "under-cycle:c", "under-cycle:d"]) && j(under.cycles) === j([["a", "b"]]) && j(under.excluded) === j(["a", "b", "c", "d"]), "nodes under a cycle are reported separately and excluded");
assert(buildOutline([n("a", "b", 1), n("b", "a", 1)], { orphans: "promote" }).flat.length === 0, "cycles are never promoted");
const two = buildOutline([n("q", "r", 1), n("r", "q", 1), n("a", "b", 1), n("b", "a", 1)]);
assert(j(two.cycles) === j([["a", "b"], ["q", "r"]]), "several cycles, sorted");
assert(j(buildOutline([n("x", "ghost", 1), n("y", "x", 1), n("z", "q", 1), n("q", "z", 1)]).issues.map(i => i.code)) === j(["orphan", "cycle", "cycle"]), "orphan and cycle in one outline");

// Depth and size limits, and no stack overflow.
const chain = (len: number) => Array.from({ length: len }, (_, i) => n(`d${i}`, i ? `d${i - 1}` : null, 1));
const okDepth = buildOutline(chain(MAX_OUTLINE_DEPTH));
assert(okDepth.ok && okDepth.flat.length === MAX_OUTLINE_DEPTH && okDepth.flat.at(-1)!.depth === MAX_OUTLINE_DEPTH - 1, "the deepest allowed node is kept");
const tooDeep = buildOutline(chain(MAX_OUTLINE_DEPTH + 3));
assert(j(tooDeep.issues) === j([{ code: "too-deep", id: `d${MAX_OUTLINE_DEPTH}` }]) && tooDeep.flat.length === MAX_OUTLINE_DEPTH && tooDeep.excluded.length === 3, "too deep reported once and the subtree is left out");
const started = Date.now();
const longChain = buildOutline(chain(MAX_OUTLINE_NODES));
assert(longChain.flat.length === MAX_OUTLINE_DEPTH && !!longChain.issues.length && Date.now() - started < 3000, "a 10,000-node chain neither overflows nor crawls");
const wide = buildOutline(Array.from({ length: MAX_OUTLINE_NODES }, (_, i) => n(`w${i}`, null, i)));
assert(wide.ok && wide.roots.length === MAX_OUTLINE_NODES, "10,000 siblings");
assert(j(buildOutline(Array.from({ length: MAX_OUTLINE_NODES + 2 }, (_, i) => n(`w${i}`, null, i))).issues) === j([{ code: "too-many-nodes" }]), "node cap reported once");
const bigCycle = Array.from({ length: 5000 }, (_, i) => n(`c${String(i).padStart(4, "0")}`, `c${String((i + 1) % 5000).padStart(4, "0")}`, 1));
assert(buildOutline(bigCycle).cycles[0].length === 5000, "a 5,000-node cycle is found");

// Titles in Hebrew and Greek pass through, and ids are exact.
const heb = n("ב1", null, 1, "בְּרֵאשִׁית"), grk = n("γ1", "ב1", 1, "Ἐν ἀρχῇ");
const uni = buildOutline([grk, heb]);
assert(uni.ok && (uni.flat[0].node as N).title === "בְּרֵאשִׁית" && (uni.flat[1].node as N).title === "Ἐν ἀρχῇ" && uni.flat[0].node === heb, "extra fields pass through and nodes are not copied");
assert(order([n("A", null, 1), n("a", null, 2)]) === "A,a" && buildOutline([n("A", null, 1), n("a", "A", 1)]).ok, "ids are case-sensitive");

// Reorder helper.
const flatTree = [n("a", null, 0), n("b", null, 1), n("c", null, 2), n("a1", "a", 0), n("a2", "a", 1)];
const mv = (id: string, parent: string | null, index: number, nodes = flatTree) => moveOutlineNode(nodes, id, parent, index);
const ids = (r: ReturnType<typeof mv>) => (r.ok ? order(r.nodes) : r.reason);
assert(ids(mv("c", null, 0)) === "c,a,a1,a2,b" && j((mv("c", null, 0) as { changed: string[] }).changed) === j(["a", "b", "c"]), "move to the front renumbers only that group");
assert(ids(mv("a", null, 2)) === "b,c,a,a1,a2", "move to the end");
assert(ids(mv("a", null, 99)) === "b,c,a,a1,a2" && ids(mv("a", null, 1)) === "b,a,a1,a2,c", "index is clamped and counted after lifting the node out");
assert((mv("b", null, 1) as { changed: string[] }).changed.length === 0 && ids(mv("b", null, 1)) === order(flatTree), "moving a node to where it already is changes nothing");
assert(ids(mv("c", "a", 1)) === "a,a1,c,a2,b" && j((mv("c", "a", 1) as { changed: string[] }).changed) === j(["a2", "c"]), "move under another parent changes only the nodes whose parent or position changed");
const moved = mv("c", "a", 0) as { ok: true; nodes: N[] };
assert(moved.nodes.find(x => x.id === "c")!.parentId === "a" && moved.nodes.find(x => x.id === "b")!.sortOrder === 1 && moved.nodes.find(x => x.id === "c")!.sortOrder === 0, "parent and order updated, old group closed up");
assert(ids(mv("a1", null, 0)) === "a1,a,a2,b,c", "promote a child to the top level");
assert(ids(mv("a", "a1", 0)) === "into-own-subtree" && ids(mv("a", "a", 0)) === "into-own-subtree" && ids(mv("a", "a2", 0)) === "into-own-subtree", "cannot move a node into itself or its descendants");
assert(ids(mv("nope", null, 0)) === "unknown-node" && ids(mv("a", "nope", 0)) === "unknown-parent", "unknown node or parent");
for (const bad of [-1, 1.5, NaN, "0" as unknown as number, undefined as unknown as number]) assert(ids(mv("a", null, bad)) === "invalid-index", `index ${String(bad)}`);
assert(ids(mv("a", null, 0, [n("a", "ghost", 0)])) === "invalid-outline" && ids(mv("a", null, 0, [n("a", "b", 0), n("b", "a", 0)])) === "invalid-outline" && ids(mv("a", null, 0, [n("a", null, 0), n("a", null, 1)])) === "invalid-outline", "will not reorder an unsound outline");
// Gaps and duplicates are renumbered in the groups that move, leaving other groups alone.
const messy = [n("a", null, 10), n("b", null, 10), n("c", null, 50), n("x", "a", 7)];
const messyMove = mv("c", null, 0, messy) as { ok: true; nodes: N[]; changed: string[] };
assert(messy.length === 4 && ids(messyMove) === "c,a,x,b" && messyMove.nodes.find(x => x.id === "x")!.sortOrder === 7 && !messyMove.changed.includes("x"), "renumbering is limited to the affected sibling group");
assert(buildOutline(messyMove.nodes).ok, "a move out of a group with colliding orders leaves the groups it touched clean");
const mid = mv("b", "a", 0) as { ok: true; nodes: N[]; changed: string[] };
assert(order(mid.nodes) === "a,b,a1,a2,c" && mid.nodes.find(x => x.id === "c")!.sortOrder === 1 && j(mid.changed) === j(["a1", "a2", "b", "c"]), "leaving the middle of a group closes the gap behind it");
assert(order([n("q", null, 5), n("m", null, 5), n("z", null, 1)]) === "z,m,q" && order([n("m", null, 5), n("q", null, 5), n("z", null, 1)]) === "z,m,q", "ties are broken by id whatever the input order");
assert(j(buildOutline([n("o2", "o1", 1), n("o1", "o", 1), n("o", "ghost", 1)]).excluded) === j(["o", "o1", "o2"]), "excluded ids are sorted, not in input order");
assert(j(buildOutline([n("c", "b", 1), n("b", "a", 1), n("a", "c", 1)]).cycles) === j([["a", "c", "b"]]) && j(buildOutline([n("c", "b", 1), n("b", "a", 1), n("a", "c", 1)]).cycles) === j(buildOutline([n("a", "c", 1), n("b", "a", 1), n("c", "b", 1)]).cycles), "a cycle is reported the same way wherever the walk enters it");
// Result is always a sound outline; input never mutated; extra fields kept.
const hebMove = mv("γ1", null, 0, [heb, grk, n("z", null, 5, "ζ")]) as { ok: true; nodes: N[] };
assert(buildOutline(hebMove.nodes).ok && hebMove.nodes.find(x => x.id === "γ1")!.title === "Ἐν ἀρχῇ", "titles survive a move");
const frozen = Object.freeze(flatTree.map(x => Object.freeze({ ...x })));
assert(j(mv("c", "a", 0, frozen as unknown as N[])) === j(mv("c", "a", 0)), "frozen input, same result");
for (const [id, parent, idx] of [["a", "b", 0], ["c", "a", 1], ["a2", null, 2], ["b", "a1", 0]] as const) {
  const r = mv(id, parent, idx);
  assert(r.ok && buildOutline(r.nodes).ok && r.nodes.length === flatTree.length, `move ${id} keeps the outline sound`);
}

console.log("outline tree checks passed");
