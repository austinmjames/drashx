// Claude (#159): the four editor moves (up, down, promote, demote) expressed over the validated
// outline contract. Pure: each returns a new node list and never writes anywhere.
import { buildOutline, moveOutlineNode, type OutlineNode, type OutlinePlaced } from "./outline-tree";

export type OutlineAction = "up" | "down" | "promote" | "demote";

// The list the action would produce, or null when it is not valid from this position.
export function applyOutlineAction<T extends OutlineNode>(nodes: readonly T[], id: string, action: OutlineAction): T[] | null {
  const built = buildOutline(nodes);
  // A broken outline (cycles, orphans, duplicate or invalid nodes) is refused by the move below.
  const find = (nodeId: string | null) => built.flat.find(placed => placed.node.id === nodeId);
  const current = find(id);
  if (!current) return null;
  const siblingsOf = (placed: OutlinePlaced<T>) => find(placed.node.parentId ?? null)?.children ?? built.roots;
  const siblings = siblingsOf(current), at = siblings.indexOf(current);
  let parent = current.node.parentId ?? null, index: number;
  if (action === "up") { if (at === 0) return null; index = at - 1; }
  else if (action === "down") { if (at === siblings.length - 1) return null; index = at + 1; }
  else if (action === "demote") {
    if (at === 0) return null;
    parent = siblings[at - 1].node.id;
    index = siblings[at - 1].children.length;
  } else {
    const above = find(parent);
    if (!above) return null;
    parent = above.node.parentId ?? null;
    index = siblingsOf(above).indexOf(above) + 1;
  }
  const moved = moveOutlineNode(nodes, id, parent, index);
  // A demoted subtree can cross the depth limit, which the move itself does not check.
  return moved.ok && buildOutline(moved.nodes).flat.length === nodes.length ? moved.nodes : null;
}
