"use client";

import { useRef, type ReactNode } from "react";

export function DraggablePage({ id, section, draggable, action, children }: {
  id: number; section: string; draggable: boolean; action: (data: FormData) => Promise<void>; children: ReactNode;
}) {
  const form = useRef<HTMLFormElement>(null);
  const source = useRef<HTMLInputElement>(null);
  const mime = `application/x-drashx-page-${section}`;
  return <li className="grid min-w-0 gap-3 rounded border border-border-subtle p-4" onDragOver={(event) => {
    if (!draggable || !event.dataTransfer.types.includes(mime)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }} onDrop={(event) => {
    if (!draggable || !event.dataTransfer.types.includes(mime)) return;
    event.preventDefault();
    const from = event.dataTransfer.getData(mime);
    if (!source.current || !/^\d+$/.test(from) || Number(from) === id) return;
    source.current.value = from;
    form.current?.requestSubmit();
  }}>
    {draggable && <>
      <span aria-hidden="true" draggable className="hidden cursor-grab justify-self-start text-sm text-fg-secondary lg:inline-flex"
        onDragStart={(event) => {
          event.dataTransfer.setData(mime, String(id));
          event.dataTransfer.effectAllowed = "move";
        }}>Drag to reorder</span>
      <form ref={form} action={action} hidden>
        <input type="hidden" name="action" value="drag" />
        <input type="hidden" name="id" ref={source} />
        <input type="hidden" name="target" value={id} />
      </form>
    </>}
    {children}
  </li>;
}
