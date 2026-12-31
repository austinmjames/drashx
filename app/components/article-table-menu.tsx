"use client";

import { useEditorState, type Editor } from "@tiptap/react";
import { BetweenHorizontalEnd, BetweenVerticalEnd, Check, Columns2, PanelTop, Rows2, Table, Trash2, type LucideIcon } from "lucide-react";
import { useEffect, useId, useRef, type MouseEvent } from "react";
import type { Command } from "@tiptap/pm/state";
import { insertTable, runTableCommand, tableCommands, tableState } from "./article-table";
import { anchoredSurfaceClass } from "./dialog-surface";
import { editorToolClass } from "./editor-chrome";
import { useAnchoredPopover } from "./help-popover";

const rowClass = "flex min-h-11 w-full min-w-0 items-center gap-3 rounded-xl px-3 text-start text-sm hover:bg-md-surface-high focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring aria-disabled:cursor-not-allowed aria-disabled:text-fg-secondary aria-disabled:hover:bg-transparent";

/** One tool for tables (#284): it inserts one, and inside a table it opens that table's options. */
export function ArticleTableMenu({ editor, disabled }: { editor: Editor; disabled?: boolean }) {
  const id = useId(), trigger = useRef<HTMLButtonElement>(null), popup = useRef<HTMLDivElement>(null);
  const table = useEditorState({ editor, selector: ({ editor: e }) => e ? tableState(e.state) : null });
  useAnchoredPopover(trigger, popup);
  useEffect(() => {
    const panel = popup.current;
    if (!panel) return;
    const toggled = () => {
      const at = document.activeElement;
      // Opened by keyboard, the options take the focus. A mouse or finger leaves the cursor in the cell.
      if (panel.matches(":popover-open")) { if (at === trigger.current) panel.querySelector<HTMLElement>("button")?.focus(); }
      else if ((at === trigger.current || at === document.body || panel.contains(at)) && !editor.isDestroyed) editor.commands.focus(undefined, { scrollIntoView: false });
    };
    panel.addEventListener("toggle", toggled);
    return () => panel.removeEventListener("toggle", toggled);
  }, [editor]);
  const inside = table !== null;
  useEffect(() => { const panel = popup.current; if (!inside && panel?.matches(":popover-open")) panel.hidePopover(); }, [inside]);
  const item = (label: string, Icon: LucideIcon, command: Command, allowed = true, pressed?: boolean) =>
    <button type="button" aria-disabled={!allowed || undefined} aria-pressed={pressed} className={rowClass} onClick={() => { if (allowed) runTableCommand(editor, command); }}>
      <Icon aria-hidden="true" strokeWidth={1.5} className="size-5 shrink-0 text-fg-secondary" /><span className="min-w-0 flex-1">{label}</span>{pressed && <Check aria-hidden="true" strokeWidth={1.5} className="size-4 shrink-0" />}</button>;
  return <span className="contents" onMouseDown={event => event.preventDefault()}>
    <button ref={trigger} type="button" data-table-menu disabled={disabled} aria-label={inside ? "Table options" : "Insert table"} title={inside ? "Table options" : "Insert table"}
      {...(inside ? { popoverTarget: id } : { onClick: (event: MouseEvent) => {
        // The button opens the options as soon as the table is there. This click must not open them too.
        event.preventDefault();
        runTableCommand(editor, insertTable);
        editor.commands.focus();
      } })}
      className={`${editorToolClass} ${inside ? "before:bg-fg-primary/15" : ""}`}><Table aria-hidden="true" className="size-5" /></button>
    <div ref={popup} id={id} popover="auto" role="group" aria-label="Table options" style={{ visibility: "hidden" }} className={`${anchoredSurfaceClass} fixed inset-auto m-0 w-60 p-1 font-sans`}>
      {item("Add row", BetweenHorizontalEnd, tableCommands.addRowAfter, table?.canAddRow)}
      {item("Add column", BetweenVerticalEnd, tableCommands.addColumnAfter, table?.canAddColumn)}
      {item("Heading row", PanelTop, tableCommands.toggleHeaderRow, true, table?.headed ?? false)}
      <div className="mt-1 border-t border-border-subtle pt-1">
        {item("Delete row", Rows2, tableCommands.deleteRow, table?.canDeleteRow)}
        {item("Delete column", Columns2, tableCommands.deleteColumn, table?.canDeleteColumn)}
        {item("Delete table", Trash2, tableCommands.deleteTable)}
      </div>
    </div>
    <span role="status" className="sr-only">{table ? `Table, ${table.columns} ${table.columns === 1 ? "column" : "columns"}, ${table.rows} ${table.rows === 1 ? "row" : "rows"}. Tab moves to the next cell. Alt and F10 open table options.` : ""}</span>
  </span>;
}
