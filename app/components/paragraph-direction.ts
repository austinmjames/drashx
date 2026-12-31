import { Extension } from "@tiptap/core";
import type { Node } from "@tiptap/pm/model";
import { Plugin } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { proseDirection, tableDirection } from "@/lib/prose-direction";

// Document nodes never change in place, so only paragraphs being edited are read again.
const known = new WeakMap<Node, "ltr" | "rtl">();
function cellTexts(table: Node) {
  const found: string[] = [];
  table.forEach(row => row.forEach(cell => { found.push(cell.textContent); }));
  return found;
}
function directionOf(node: Node) {
  let direction = known.get(node);
  if (!direction) known.set(node, direction = node.type.name === "table" ? tableDirection(cellTexts(node)) : proseDirection(node.textContent));
  return direction;
}
// These follow the list or table around them.
const within = new Set(["listItem", "tableRow", "tableHeader", "tableCell"]);
function directions(doc: Node) {
  const found: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (node.isInline) return false;
    if (!within.has(node.type.name)) found.push(Decoration.node(pos, pos + node.nodeSize, { dir: directionOf(node) }));
    return !node.isTextblock;
  });
  return DecorationSet.create(doc, found);
}

/** Starts each paragraph, heading and list on its own side while writing. Nothing is added to the saved document. */
export const ParagraphDirection = Extension.create({
  name: "paragraphDirection",
  addProseMirrorPlugins() {
    const plugin: Plugin<DecorationSet> = new Plugin<DecorationSet>({
      state: { init: (_, state) => directions(state.doc), apply: (tr, value) => tr.docChanged ? directions(tr.doc) : value },
      props: { decorations: state => plugin.getState(state) },
    });
    return [plugin];
  },
});
