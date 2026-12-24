// Claude (#159): first slice of custom manuscript outlines, a pure outline tree validator and
// reorder helper over a flat list of nodes. No editor, database, project details or UI.
//
// A node is `{ id, parentId, sortOrder }` plus any extra fields the caller carries (titles in
// Hebrew or Greek pass through untouched). Siblings are ordered by `sortOrder`, then `id`, so the
// order is always total. Nothing is moved silently: nodes that cannot be placed (cycles, missing
// parents, too deep) are listed, and an orphan is promoted to the top level only if asked.
// All walks are iterative, so very deep or very wide input cannot overflow the stack.

export type OutlineNode = { id: string; parentId: string | null; sortOrder: number };
export type OutlinePlaced<T extends OutlineNode> = { node: T; depth: number; children: OutlinePlaced<T>[] };

export type OutlineIssueCode =
  | "invalid-node" | "duplicate-id" | "duplicate-sort-order" | "orphan" | "cycle" | "under-cycle" | "too-deep" | "too-many-nodes";
export type OutlineIssue = { code: OutlineIssueCode; id?: string; parentId?: string | null };

export type OutlineResult<T extends OutlineNode> = {
  roots: OutlinePlaced<T>[];
  // Depth-first, parent before children, siblings in order: the reading order of the outline.
  flat: OutlinePlaced<T>[];
  issues: OutlineIssue[];
  // Each cycle once, as its ids in walk order starting from the smallest id.
  cycles: string[][];
  // Nodes left out of the tree (orphans and their subtrees, cycles, and what hangs under a cycle).
  excluded: string[];
  ok: boolean;
};

export const MAX_OUTLINE_NODES = 10_000;
export const MAX_OUTLINE_DEPTH = 12;
export const MAX_SORT_ORDER = 1_000_000_000;

const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const byOrder = (a: OutlineNode, b: OutlineNode) => a.sortOrder - b.sortOrder || compareText(a.id, b.id);
const validId = (value: unknown): value is string => typeof value === "string" && value.length > 0 && value.length <= 128;
const validNode = (n: unknown): n is OutlineNode => {
  if (!n || typeof n !== "object") return false;
  const c = n as Record<string, unknown>;
  return validId(c.id) && (c.parentId === null || c.parentId === undefined || validId(c.parentId)) &&
    typeof c.sortOrder === "number" && Number.isInteger(c.sortOrder) && c.sortOrder >= 0 && c.sortOrder <= MAX_SORT_ORDER;
};
const parentOf = (n: OutlineNode) => n.parentId ?? null;

export function buildOutline<T extends OutlineNode>(input: readonly T[], options: { orphans?: "exclude" | "promote" } = {}): OutlineResult<T> {
  const issues: OutlineIssue[] = [];
  const nodes = new Map<string, T>();
  const list = Array.isArray(input) ? input : [];
  list.forEach((raw, index) => {
    if (index >= MAX_OUTLINE_NODES) { if (index === MAX_OUTLINE_NODES) issues.push({ code: "too-many-nodes" }); return; }
    if (!validNode(raw)) { issues.push({ code: "invalid-node" }); return; }
    if (nodes.has(raw.id)) { issues.push({ code: "duplicate-id", id: raw.id }); return; }
    nodes.set(raw.id, raw as T);
  });

  // Resolve where each node's parent chain ends: at the top ("root"), at a missing parent
  // ("missing") or in a loop ("cycle"). Iterative, with memo, so each node is walked once.
  type Fate = "root" | "missing" | "cycle";
  const fate = new Map<string, Fate>();
  const cycles: string[][] = [];
  const inCycle = new Set<string>();
  for (const start of nodes.keys()) {
    if (fate.has(start)) continue;
    const path: string[] = [];
    const onPath = new Map<string, number>();
    let current: string | null = start;
    let result: Fate | null = null;
    while (result === null) {
      if (current === null) { result = "root"; break; }
      const known = fate.get(current);
      if (known) { result = known; break; }
      if (onPath.has(current)) {
        const loop = path.slice(onPath.get(current)!);
        const first = loop.reduce((min, id, i) => (compareText(id, loop[min]) < 0 ? i : min), 0);
        cycles.push([...loop.slice(first), ...loop.slice(0, first)]);
        for (const id of loop) inCycle.add(id);
        result = "cycle";
        break;
      }
      const node = nodes.get(current);
      if (!node) { result = "missing"; break; }
      onPath.set(current, path.length);
      path.push(current);
      current = parentOf(node);
    }
    for (const id of path) fate.set(id, result);
  }
  cycles.sort((a, b) => compareText(a[0], b[0]));

  const promote = options.orphans === "promote";
  const excluded: string[] = [];
  const children = new Map<string | null, T[]>();
  for (const node of nodes.values()) {
    const f = fate.get(node.id)!;
    const parent = parentOf(node);
    const parentMissing = parent !== null && !nodes.has(parent);
    if (f === "cycle") {
      excluded.push(node.id);
      issues.push(inCycle.has(node.id) ? { code: "cycle", id: node.id } : { code: "under-cycle", id: node.id });
      continue;
    }
    if (f === "missing") {
      if (parentMissing) issues.push({ code: "orphan", id: node.id, parentId: parent });
      if (!promote) { excluded.push(node.id); continue; }
    }
    const key = f === "missing" && parentMissing ? null : parent;
    (children.get(key) ?? children.set(key, []).get(key)!).push(node);
  }
  for (const group of children.values()) group.sort(byOrder);
  for (const [parent, group] of children) {
    for (let i = 1; i < group.length; i++) {
      if (group[i].sortOrder === group[i - 1].sortOrder && (i === 1 || group[i - 2].sortOrder !== group[i].sortOrder)) {
        issues.push({ code: "duplicate-sort-order", parentId: parent });
      }
    }
  }

  // Depth-first walk. Anything deeper than the limit is left out with its subtree.
  const roots: OutlinePlaced<T>[] = [];
  const flat: OutlinePlaced<T>[] = [];
  const stack: { placed: OutlinePlaced<T>; owner: OutlinePlaced<T>[] }[] = [];
  const push = (group: T[] | undefined, depth: number, owner: OutlinePlaced<T>[]) => {
    const placed = (group ?? []).map(node => ({ node, depth, children: [] as OutlinePlaced<T>[] }));
    for (let i = placed.length - 1; i >= 0; i--) stack.push({ placed: placed[i], owner });
  };
  push(children.get(null), 0, roots);
  while (stack.length) {
    const { placed, owner } = stack.pop()!;
    if (placed.depth >= MAX_OUTLINE_DEPTH) {
      issues.push({ code: "too-deep", id: placed.node.id });
      const drop = [placed.node.id];
      while (drop.length) { const id = drop.pop()!; excluded.push(id); for (const child of children.get(id) ?? []) drop.push(child.id); }
      continue;
    }
    owner.push(placed);
    flat.push(placed);
    push(children.get(placed.node.id), placed.depth + 1, placed.children);
  }
  // `owner.push` in pop order keeps siblings in order because each group was pushed reversed.
  excluded.sort(compareText);
  return { roots, flat, issues, cycles, excluded, ok: issues.length === 0 };
}

export type MoveResult<T extends OutlineNode> =
  | { ok: true; nodes: T[]; changed: string[] }
  | { ok: false; reason: "unknown-node" | "unknown-parent" | "into-own-subtree" | "invalid-index" | "invalid-outline" };

// Moves one node under `newParentId` (null for the top level) at `index` among its new siblings
// (0 = first; counted after the node is lifted out, and clamped to the end). Only the two sibling
// groups involved are renumbered 0..n-1, so nothing else changes. The outline must be structurally
// sound (no cycles, orphans, duplicate ids or invalid nodes); duplicate sortOrders are allowed.
export function moveOutlineNode<T extends OutlineNode>(input: readonly T[], id: string, newParentId: string | null, index: number): MoveResult<T> {
  if (!Number.isInteger(index) || index < 0) return { ok: false, reason: "invalid-index" };
  const built = buildOutline(input);
  // Every node must be placed: cycles, orphans, duplicate ids, invalid or too-deep nodes all leave
  // some out. Colliding sortOrders are tolerated, since a move renumbers that group.
  if (built.flat.length !== (Array.isArray(input) ? input.length : 0)) return { ok: false, reason: "invalid-outline" };
  const byId = new Map(input.map(n => [n.id, n] as const));
  const moving = byId.get(id);
  if (!moving) return { ok: false, reason: "unknown-node" };
  if (newParentId !== null && !byId.has(newParentId)) return { ok: false, reason: "unknown-parent" };
  for (let walk: string | null = newParentId; walk !== null; walk = parentOf(byId.get(walk)!)) {
    if (walk === id) return { ok: false, reason: "into-own-subtree" };
  }
  const oldParent = parentOf(moving);
  const siblings = (parent: string | null) => input.filter(n => parentOf(n) === parent).sort(byOrder);
  const target = siblings(newParentId).filter(n => n.id !== id);
  target.splice(index, 0, moving); // splice appends when index is past the end
  const patches = new Map<string, { parentId: string | null; sortOrder: number }>();
  target.forEach((n, i) => patches.set(n.id, { parentId: newParentId, sortOrder: i }));
  if (oldParent !== newParentId) siblings(oldParent).filter(n => n.id !== id).forEach((n, i) => patches.set(n.id, { parentId: oldParent, sortOrder: i }));
  const changed: string[] = [];
  const nodes = input.map(n => {
    const patch = patches.get(n.id);
    if (!patch || (parentOf(n) === patch.parentId && n.sortOrder === patch.sortOrder)) return n;
    changed.push(n.id);
    return { ...n, ...patch };
  });
  return { ok: true, nodes, changed: changed.sort(compareText) };
}
