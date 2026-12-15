"use client";

import { GripVertical } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { showActionToast } from "@/app/components/action-toast";
import { useRouter } from "next/navigation";
import type { StudioResult } from "./studio-actions";

type DragHandle = {
  saving: boolean;
  start: (id: number, event: PointerEvent<HTMLButtonElement>) => void;
  move: (event: PointerEvent<HTMLButtonElement>) => void;
  end: (event: PointerEvent<HTMLButtonElement>) => void;
  cancel: () => void;
  key: (id: number, event: KeyboardEvent<HTMLButtonElement>) => void;
};
const DragContext = createContext<DragHandle | null>(null);
type Drag = { id: number; pointer: number; startX: number; startY: number; x: number; y: number; target: number | null; moved: boolean };
type Note = { id: number; content: ReactNode };

export function CommentaryOrder({ items, verse, canEdit, action }: {
  items: Note[]; verse: number; canEdit: boolean; action: (form: FormData) => Promise<StudioResult>;
}) {
  const [change, setChange] = useState<{ before: string; ids: number[] }>();
  const [held, setHeld] = useState<{ from: number; target: number | null }>();
  const [saving, setSaving] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const frame = useRef<number>(0);
  const router = useRouter();
  const original = items.map(n => n.id);
  const signature = original.join(",");
  const ordered = change?.before === signature ? change.ids : original;
  const byId = new Map(items.map(n => [n.id, n.content]));
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function cancel() {
    cancelAnimationFrame(frame.current);
    drag.current = null;
    setHeld(undefined);
  }

  function detectTarget(d: Drag) {
    const card = document.elementFromPoint(d.x, d.y)?.closest<HTMLElement>("[data-commentary-order-item]");
    const value = list.current?.contains(card ?? null) && card ? Number(card.dataset.commentaryOrderItem) : null;
    if (d.target === value) return;
    d.target = value;
    setHeld({ from: d.id, target: d.target });
  }

  function scrollNearEdge() {
    const d = drag.current;
    if (!d) return;
    if (d.moved) {
      const box = list.current?.closest<HTMLElement>("dialog, aside");
      const bounds = box?.getBoundingClientRect();
      if (box && bounds) {
        const margin = Math.min(70, bounds.height / 4);
        if (d.y < bounds.top + margin) box.scrollBy(0, -12);
        else if (d.y > bounds.bottom - margin) box.scrollBy(0, 12);
      }
      detectTarget(d);
    }
    frame.current = requestAnimationFrame(scrollNearEdge);
  }

  function start(id: number, event: PointerEvent<HTMLButtonElement>) {
    if (saving || drag.current || event.button !== 0) return;
    const { clientX: x, clientY: y, pointerId: pointer } = event;
    drag.current = { id, pointer, startX: x, startY: y, x, y, moved: false, target: id };
    event.currentTarget.setPointerCapture(pointer);
    frame.current = requestAnimationFrame(scrollNearEdge);
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.pointer !== event.pointerId) return;
    d.x = event.clientX;
    d.y = event.clientY;
    if (!d.moved && Math.hypot(d.x - d.startX, d.y - d.startY) < 8) return;
    if (!d.moved) { d.moved = true; setHeld({ from: d.id, target: d.target }); }
    detectTarget(d);
  }

  async function save(from: number, to: number, keyboard: boolean) {
    const oldIndex = ordered.indexOf(from);
    const newIndex = ordered.indexOf(to);
    if (saving || oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return;
    const ids = ordered.slice();
    ids.splice(oldIndex, 1);
    ids.splice(newIndex, 0, from);
    setSaving(true);
    setChange({ before: signature, ids });
    if (keyboard) requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(`[data-drag-handle="${from}"]`)?.focus());
    const form = new FormData();
    form.set("op", "reorder");
    form.set("verse", String(verse));
    form.set("order", JSON.stringify(ids));
    try {
      const result = await action(form);
      if (!result.ok) { setChange(undefined); showActionToast(result.message, "error"); return; }
      showActionToast(result.message);
      router.refresh();
    } catch {
      setChange(undefined);
      showActionToast("Commentary order couldn’t be saved.", "error");
    } finally { setSaving(false); }
  }

  function end(event: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.pointer !== event.pointerId) return;
    cancel();
    if (d.moved && d.target !== null) void save(d.id, d.target, false);
  }

  function key(id: number, event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const index = ordered.indexOf(id) + (event.key === "ArrowUp" ? -1 : 1);
    if (ordered[index] != null) void save(id, ordered[index], true);
  }

  return <DragContext.Provider value={canEdit && items.length > 1 ? { saving, start, move, end, cancel, key } : null}>
    <div ref={list} className="grid min-w-0 gap-3" aria-label="Commentary notes" aria-busy={saving}>
      {ordered.map(id => <div key={id} data-commentary-order-item={id}
        className={`min-w-0 rounded-2xl ${held?.from === id ? "opacity-65" : held?.target === id ? "ring-2 ring-md-primary" : ""}`}>
        {byId.get(id)}
      </div>)}
    </div>
  </DragContext.Provider>;
}

export function CommentaryDragHandle({ id }: { id: number }) {
  const context = useContext(DragContext);
  if (!context) return null;
  return <button type="button" data-drag-handle={id} aria-label="Reorder commentary" title="Drag to reorder or use the Up and Down arrow keys"
    aria-keyshortcuts="ArrowUp ArrowDown" aria-disabled={context.saving}
    className="inline-flex size-11 touch-none select-none cursor-grab items-center justify-center rounded-full text-fg-secondary-elevated hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring active:cursor-grabbing aria-disabled:opacity-45"
    onPointerDown={event => context.start(id,event)} onPointerMove={context.move} onPointerUp={context.end}
    onPointerCancel={context.cancel} onLostPointerCapture={context.cancel} onKeyDown={event => context.key(id,event)}>
    <GripVertical aria-hidden="true" className="size-5" />
  </button>;
}
