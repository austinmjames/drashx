"use client";

import { ChevronDown, LayoutTemplate } from "lucide-react";
import { useId, useRef, useState } from "react";
import { accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { commentaryTemplates } from "@/lib/commentary-templates";

export function CommentaryTemplatePicker({ insert }: { insert: (id: string) => boolean }) {
  const [selected, setSelected] = useState<string>(commentaryTemplates[0].id);
  const details = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const help = useId();
  const template = commentaryTemplates.find(item => item.id === selected) ?? commentaryTemplates[0];
  function close() {
    if (details.current) details.current.open = false;
  }
  return <details ref={details} className="group min-w-0" onKeyDown={event => {
    if (event.key !== "Escape" || !event.currentTarget.open) return;
    event.preventDefault();
    event.stopPropagation();
    close();
    trigger.current?.focus();
  }}>
    <summary ref={trigger}
      className={`${accountSecondaryButtonClass} w-fit cursor-pointer list-none px-3 [&::-webkit-details-marker]:hidden`}>
      <LayoutTemplate aria-hidden="true" className="size-4" /> Use a template
      <ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180" />
    </summary>
    <div className="mt-2 grid min-w-0 gap-2 rounded-xl bg-surface-elevated p-3">
      <label className="grid min-w-0 gap-1 text-sm font-medium">Commentary template
        <select value={template.id} onChange={event => { event.stopPropagation(); setSelected(event.target.value); }}
          className={accountControlClass} aria-describedby={help}>
          {commentaryTemplates.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>
      </label>
      <p id={help} className="text-sm text-fg-secondary">{template.summary} Adds an outline below your draft.</p>
      <button type="button" className={`${accountSecondaryButtonClass} w-fit`} onClick={() => { if (insert(template.id)) close(); }}>
        Add outline
      </button>
    </div>
  </details>;
}
