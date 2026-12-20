import { Node, type Editor } from "@tiptap/core";
import { isHistoryTransaction } from "@tiptap/pm/history";
import { Fragment, Slice, type Node as ProseNode, type NodeType } from "@tiptap/pm/model";
import { Plugin } from "@tiptap/pm/state";
import { footnoteLimit, footnoteNode, readFootnoteBody } from "@/lib/manuscript-footnotes";

export const replaceFootnoteDocument = "drashx.replace-footnote-document";
export function newFootnoteKey() { return globalThis.crypto.randomUUID(); }

export function footnoteEntries(doc?: ProseNode) {
  const notes: { pos: number; number: number; key: string; body: string; size: number }[] = [];
  doc?.descendants((node, pos) => {
    if (node.type.name !== footnoteNode) return;
    notes.push({pos, number: notes.length + 1, key: node.attrs.key, body: node.attrs.body, size: node.nodeSize});
    return false;
  });
  return notes;
}

export function copyFootnoteSlice(slice: Slice, type: NodeType) {
  const visit = (fragment: Fragment): Fragment => {
    const children: ProseNode[] = [];
    fragment.forEach(node => {
      if (node.type === type) {
        const body = readFootnoteBody(node.attrs.body);
        children.push(body ? type.create({...node.attrs, body, key:newFootnoteKey()}, null, node.marks)
          : type.schema.text(`{${Number(node.attrs.number) || 1}}`, node.marks));
      } else children.push(node.isLeaf ? node : node.copy(visit(node.content)));
    });
    return Fragment.fromArray(children);
  };
  return new Slice(visit(slice.content), slice.openStart, slice.openEnd);
}

type ConfirmFootnoteRemoval = (editor: Editor, count: number, apply: () => void) => void;

export const FootnoteReference = Node.create<{ confirmRemoval?: ConfirmFootnoteRemoval }>({
  addOptions: () => ({}),
  name: footnoteNode,
  group: "inline",
  inline: true,
  atom: true,
  addAttributes() {
    return {
      number: { default: 1, parseHTML: el => Number(el.getAttribute("data-dx-footnote")) || 1 },
      key: { default: null, rendered: false },
      body: { default: "", rendered: false, parseHTML: el => readFootnoteBody(el.getAttribute("data-dx-footnote-text")) ?? "" },
    };
  },
  parseHTML() { return [{ tag: "span[data-dx-footnote][data-dx-footnote-text]" }]; },
  renderText({node}) { return `{${node.attrs.number}}`; },
  renderHTML({node}) {
    return ["span", {"data-dx-footnote":node.attrs.number, "data-dx-footnote-text":node.attrs.body,
      class:"mx-0.5 whitespace-nowrap rounded bg-surface-elevated px-1 font-mono text-sm"}, `{${node.attrs.number}}`];
  },
  addProseMirrorPlugins() {
    const type = this.type;
    const editor = this.editor;
    const confirmRemoval = this.options.confirmRemoval;
    return [new Plugin({
      props: { transformPasted: slice => copyFootnoteSlice(slice, type) },
      filterTransaction(tr, previous) {
        if (!tr.docChanged || tr.getMeta(replaceFootnoteDocument) || isHistoryTransaction(tr)) return true;
        const prior = footnoteEntries(previous.doc);
        const next = footnoteEntries(tr.doc);
        if (next.length > footnoteLimit && next.length > prior.length) {
          globalThis.alert?.(`Use at most ${footnoteLimit} footnotes in one document.`);
          return false;
        }
        const retained = new Set(next.map(note => note.key));
        const removed = prior.filter(note => !retained.has(note.key)).length;
        if (!removed) return true;
        if (!confirmRemoval) return Boolean(globalThis.confirm?.(removed === 1 ? "Delete this footnote?" : `Delete these ${removed} footnotes?`));
        // Wait until ProseMirror has finished processing the rejected edit.
        queueMicrotask(() => {
          if (!editor.isDestroyed && editor.state.doc.eq(tr.before)) confirmRemoval(editor, removed, () => {
            if (!editor.isDestroyed && editor.state.doc.eq(tr.before))
              editor.view.dispatch(tr.setMeta(replaceFootnoteDocument, true));
          });
        });
        return false;
      },
      appendTransaction(transactions, _old, state) {
        if (!transactions.some(tr => tr.docChanged)) return null;
        const tr = state.tr;
        const keys = new Set<string>();
        for (const note of footnoteEntries(state.doc)) {
          const node = state.doc.nodeAt(note.pos)!;
          const key = note.key && !keys.has(note.key) ? note.key : newFootnoteKey();
          keys.add(key);
          if (note.number !== node.attrs.number || key !== node.attrs.key) {
            tr.setNodeMarkup(note.pos, undefined, {...node.attrs, number:note.number,key});
          }
        }
        return tr.docChanged ? tr.setMeta(replaceFootnoteDocument, true) : null;
      },
    })];
  },
});
