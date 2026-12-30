"use client";
// Claude (#159): controlled manuscript outline editor over buildOutline / moveOutlineNode. The
// caller owns the draft (`value`) and receives each new draft through `onChange`. It saves nothing.

import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, IndentDecrease, IndentIncrease, Undo2, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { actionButtonClass } from "./action-button";
import { StatusNotice } from "./status-notice";
import { applyOutlineAction, type OutlineAction } from "@/lib/outline-actions";
import { buildOutline, type OutlineNode, type OutlinePlaced } from "@/lib/outline-tree";

export type OutlineEditorNode = OutlineNode & { title: string };

const button = `${actionButtonClass("quiet", true)} aria-disabled:cursor-default`;
const MOVES: { action: OutlineAction; label: string; done: string; Icon: typeof ArrowUp; flip?: boolean }[] = [
  { action: "up", label: "Move up", done: "moved up", Icon: ArrowUp },
  { action: "down", label: "Move down", done: "moved down", Icon: ArrowDown },
  { action: "promote", label: "Move out a level", done: "moved out a level", Icon: IndentDecrease, flip: true },
  { action: "demote", label: "Move in a level", done: "moved in a level", Icon: IndentIncrease, flip: true },
];

type Props<T> = { value: T[]; onChange: (next: T[]) => void; onCancel: () => void; /** Extra controls for the selected section, such as rename. */ selectedControls?: (node: T) => ReactNode; /** A short second line under a section title, such as the chapter it covers. */ detail?: (node: T) => ReactNode };

export function OutlineEditor<T extends OutlineEditorNode>({ value, onChange, onCancel, selectedControls, detail }: Props<T>) {
  // `seen` is the draft this component last knew about. A different `value` is a new baseline.
  const [draft, setDraft] = useState({ seen: value, initial: value, history: [] as T[][] });
  if (draft.seen !== value) setDraft({ seen: value, initial: value, history: [] });
  const [selected, setSelected] = useState(""), [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set()), [message, setMessage] = useState("");
  const tree = buildOutline(value);
  const broken = tree.flat.length !== value.length;
  const current = tree.flat.find(placed => placed.node.id === selected);
  const results = MOVES.map(move => current ? applyOutlineAction(value, selected, move.action) : null);

  function emit(next: T[], history: T[][], text: string) {
    setDraft({ seen: next, initial: draft.initial, history });
    setMessage(text);
    onChange(next);
  }
  // Open every ancestor of the selected node, so a move never hides what was moved.
  function reveal(nodes: T[], id: string) {
    const parents = new Map(nodes.map(node => [node.id, node.parentId ?? null]));
    const open = new Set(collapsed);
    for (let walk = parents.get(id); walk; walk = parents.get(walk)) open.delete(walk);
    setCollapsed(open);
  }
  function move(index: number) {
    const next = results[index];
    if (!next || !current) return;
    reveal(next, selected);
    emit(next, [...draft.history, value], `${current.node.title} ${MOVES[index].done}.`);
  }
  function undo() {
    const previous = draft.history.at(-1);
    if (!previous) return;
    reveal(previous, selected);
    emit(previous, draft.history.slice(0, -1), "Last move undone.");
  }
  function toggle(placed: OutlinePlaced<T>) {
    const open = new Set(collapsed), id = placed.node.id;
    if (!open.delete(id)) {
      open.add(id);
      // A selection that would disappear inside the closed branch moves to the branch itself.
      const inside = [...placed.children];
      while (inside.length) {
        const child = inside.pop()!;
        if (child.node.id === selected) setSelected(id);
        inside.push(...child.children);
      }
    }
    setCollapsed(open);
  }

  const rows = (group: OutlinePlaced<T>[]) => <ul className="grid grid-cols-[minmax(0,1fr)] gap-0.5">
    {group.map(placed => {
      const { node, children, depth } = placed, open = !collapsed.has(node.id);
      return <li key={node.id} className="min-w-0">
        <div className="flex min-w-0 items-center" style={{ paddingInlineStart: `${Math.min(depth, 6) * 0.75}rem` }}>
          {children.length ? <button type="button" className={`${button} shrink-0`} aria-expanded={open} aria-label={`Subsections of ${node.title}`} onClick={() => toggle(placed)}>
            {open ? <ChevronDown className="size-4" aria-hidden="true" /> : <ChevronRight className="size-4 rtl:-scale-x-100" aria-hidden="true" />}
          </button> : <span className="w-11 shrink-0" />}
          <button type="button" aria-pressed={selected === node.id} onClick={() => setSelected(node.id)} className="min-h-11 min-w-0 flex-1 rounded-xl px-3 py-2 text-start text-base wrap-anywhere hover:bg-md-surface-high focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring aria-pressed:bg-md-surface-high aria-pressed:font-semibold">
            <span dir="auto" className="block">{node.title}</span>
            {detail?.(node) && <span dir="auto" className="block text-sm font-normal text-fg-secondary">{detail(node)}</span>}
          </button>
        </div>
        {open && children.length > 0 && rows(children)}
      </li>;
    })}
  </ul>;

  return <section aria-label="Manuscript outline" className="flex min-w-0 flex-col gap-2 text-fg-primary">
    <div role="toolbar" aria-label="Move the selected section" className="sticky top-0 z-10 flex flex-wrap items-center border-b border-border-subtle bg-canvas py-1">
      {MOVES.map(({ action, label, Icon, flip }, index) => <button key={action} type="button" className={button} aria-label={label} title={label} aria-disabled={!results[index]} onClick={() => move(index)}>
        <Icon className={`size-5${flip ? " rtl:-scale-x-100" : ""}`} aria-hidden="true" />
      </button>)}
      <span className="flex-1" />
      <button type="button" className={button} aria-label="Undo last move" title="Undo last move" aria-disabled={!draft.history.length} onClick={undo}><Undo2 className="size-5 rtl:-scale-x-100" aria-hidden="true" /></button>
      <button type="button" className={button} aria-label="Discard changes" title="Discard changes" onClick={() => { if (draft.history.length) emit(draft.initial, [], "Changes discarded."); onCancel(); }}><X className="size-5" aria-hidden="true" /></button>
    </div>
    {current && selectedControls?.(current.node)}
    {broken && <StatusNotice tone="error">This outline has missing parents, loops or repeated sections, so it cannot be reordered. {value.length - tree.flat.length} of {value.length} entries are not shown.</StatusNotice>}
    <p role="status" className="text-xs text-fg-secondary">{message || (!value.length ? "No sections yet." : current ? "" : "Select a section to move it.")}</p>
    {rows(tree.roots)}
  </section>;
}
