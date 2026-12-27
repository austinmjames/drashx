import { Extension } from "@tiptap/core";
import type { Node } from "@tiptap/pm/model";
import { Plugin } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { proseDirection } from "@/lib/prose-direction";

// Document nodes never change in place, so only paragraphs being edited are read again.
const known = new WeakMap<Node, "ltr" | "rtl">();
function directionOf(node: Node) {
  let direction = known.get(node);
  if (!direction) known.set(node, direction = proseDirection(node.textContent));
  return direction;
}
function directions(doc: Node) {
  const found: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (node.isInline) return false;
    if (node.type.name !== "listItem") found.push(Decoration.node(pos, pos + node.nodeSize, { dir: directionOf(node) }));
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
