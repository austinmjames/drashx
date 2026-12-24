"use client";

import { AddAction } from "@/app/components/action-button";

import { ChevronDown, LayoutTemplate } from "lucide-react";
import { useId, useRef, useState } from "react";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { SelectMenu } from "@/app/components/select-menu";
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
      <div className="grid min-w-0 gap-1 text-sm font-medium"><span>Commentary template</span>
        <SelectMenu label="Commentary template" fullWidth value={template.id} descriptionId={help} options={commentaryTemplates.map(item=>({value:item.id,label:item.title}))} onChange={setSelected}/>
      </div>
      <p id={help} className="text-sm text-fg-secondary">{template.summary} Adds an outline below your draft.</p>
      <AddAction label="Add outline" className="w-fit" onClick={() => { if (insert(template.id)) close(); }}/>
    </div>
  </details>;
}
