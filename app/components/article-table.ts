import { Extension, Node, type Editor } from "@tiptap/core";
import { closeHistory } from "@tiptap/pm/history";
import type { Node as ProseNode } from "@tiptap/pm/model";
import { Plugin, TextSelection, type Command, type EditorState } from "@tiptap/pm/state";
import {
  addColumnAfter, addRowAfter, deleteColumn, deleteRow, deleteTable, goToNextCell, isInTable, selectedRect, tableEditing, toggleHeader,
} from "@tiptap/pm/tables";
import { TABLE_COLUMNS, TABLE_ROWS } from "@/lib/article-table";
import { showActionToast } from "./action-toast";

const roles: Record<string, string> = { table: "table", tableRow: "row", tableHeader: "header_cell", tableCell: "cell" };
const cellClass = "min-w-28 border border-border-control px-3 py-2 text-start align-top [&.selectedCell]:bg-md-surface-high";
// The table commands read these. Cells are never merged and have no set width, so they keep their defaults.
const cellAttributes = () => ({
  colspan: { default: 1, rendered: false, parseHTML: () => 1 },
  rowspan: { default: 1, rendered: false, parseHTML: () => 1 },
  colwidth: { default: null, rendered: false, parseHTML: () => null },
});

/** Tables stand between paragraphs, never inside a list or another table. */
const ArticleDocument = Node.create({ name: "doc", topNode: true, content: "(block | articleTable)+" });
const TableRow = Node.create({ name: "tableRow", content: "(tableCell | tableHeader)+", parseHTML: () => [{ tag: "tr" }], renderHTML: () => ["tr", 0] });
const TableHeader = Node.create({
  name: "tableHeader", content: "paragraph+", isolating: true, addAttributes: cellAttributes, parseHTML: () => [{ tag: "th" }],
  renderHTML: () => ["th", { scope: "col", class: `${cellClass} bg-surface-elevated font-semibold` }, 0],
});
const TableCell = Node.create({
  name: "tableCell", content: "paragraph+", isolating: true, addAttributes: cellAttributes, parseHTML: () => [{ tag: "td" }],
  renderHTML: () => ["td", { class: cellClass }, 0],
});

/** Merged headings from another editor become separate cells, with the text in the first. */
function separateCells(html: string) {
  if (!/colspan/iu.test(html)) return html;
  const page = new DOMParser().parseFromString(html, "text/html");
  for (const cell of page.querySelectorAll<HTMLTableCellElement>("td[colspan],th[colspan]")) {
    for (let extra = Math.min(cell.colSpan, TABLE_COLUMNS + 1); extra > 1; extra--) cell.after(page.createElement(cell.localName));
    cell.removeAttribute("colspan");
  }
  return page.body.innerHTML;
}

const columnsOf = (table: ProseNode) => { let most = 0; table.forEach(row => { most = Math.max(most, row.childCount); }); return most; };
const tooLarge = (doc: ProseNode) => { let found = false; doc.forEach(node => { if (node.type.name === "table" && (node.childCount > TABLE_ROWS || columnsOf(node) > TABLE_COLUMNS)) found = true; }); return found; };

const Table = Node.create({
  name: "table", group: "articleTable", content: "tableRow+", isolating: true,
  parseHTML: () => [{ tag: "table" }],
  renderHTML: () => ["div", { class: "dx-scroll my-3 max-w-full overflow-x-auto" }, ["table", { class: "w-full border-collapse" }, ["tbody", 0]]],
  extendNodeSchema: extension => ({ tableRole: roles[extension.name] }),
  addKeyboardShortcuts() {
    const next = (step: 1 | -1) => {
      const { state, view } = this.editor;
      if (!isInTable(state)) return false;
      if (goToNextCell(step)(state, view.dispatch)) return true;
      // After the last cell comes a new row, until the table is full. Then Tab leaves the text as usual.
      if (step < 0 || !tableState(state)?.canAddRow || !addRowAfter(state, view.dispatch)) return false;
      return goToNextCell(1)(view.state, view.dispatch);
    };
    return {
      Tab: () => next(1), "Shift-Tab": () => next(-1),
      "Alt-F10": () => {
        const menu = isInTable(this.editor.state) && this.editor.view.dom.closest("form")?.querySelector<HTMLElement>("[data-table-menu]");
        if (!menu) return false;
        menu.focus();
        return true;
      },
    };
  },
  addProseMirrorPlugins: () => [
    new Plugin({
      props: { transformPastedHTML: separateCells },
      filterTransaction(tr, state) {
        if (!tr.docChanged || !tooLarge(tr.doc) || tooLarge(state.doc)) return true;
        queueMicrotask(() => showActionToast(`Tables can have up to ${TABLE_COLUMNS} columns and ${TABLE_ROWS} rows.`, "error"));
        return false;
      },
    }),
    tableEditing(),
  ],
});

export const ArticleTables = Extension.create({ name: "articleTables", addExtensions: () => [ArticleDocument, Table, TableRow, TableHeader, TableCell] });

/** What the table under the cursor allows, or null outside a table. */
export function tableState(state: EditorState) {
  if (!isInTable(state)) return null;
  const { map: { width: columns, height: rows }, table } = selectedRect(state);
  return { columns, rows, headed: table.firstChild?.firstChild?.type.name === "tableHeader",
    canAddRow: rows < TABLE_ROWS, canAddColumn: columns < TABLE_COLUMNS, canDeleteRow: rows > 1, canDeleteColumn: columns > 1 };
}

/** Three columns with headings and two rows, after the paragraph being written or in place of an empty one. */
export const insertTable: Command = (state, dispatch) => {
  if (isInTable(state)) return false;
  const { table, tableRow, tableHeader, tableCell } = state.schema.nodes, { $from } = state.selection;
  const cells = (type: typeof tableCell) => tableRow.create(null, Array.from({ length: 3 }, () => type.createAndFill()!));
  const node = table.create(null, [cells(tableHeader), cells(tableCell), cells(tableCell)]);
  const block = $from.depth ? $from.node(1) : null, empty = block?.type.name === "paragraph" && !block.childCount;
  const at = !block ? $from.pos : empty ? $from.before(1) : $from.after(1);
  if (dispatch) {
    const tr = empty ? state.tr.replaceWith(at, $from.after(1), node) : state.tr.insert(at, node);
    dispatch(tr.setSelection(TextSelection.near(tr.doc.resolve(at + 1))).scrollIntoView());
  }
  return true;
};

export const tableCommands = { addRowAfter, addColumnAfter, deleteRow, deleteColumn, deleteTable, toggleHeaderRow: toggleHeader("row") };
/** Each change is undone on its own, however quickly the next one follows. */
export const runTableCommand = (editor: Editor, command: Command) => command(editor.state, tr => editor.view.dispatch(closeHistory(tr)));
