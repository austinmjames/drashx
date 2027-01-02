"use client";

import { X, type LucideIcon } from "lucide-react";
import type { MouseEvent, ReactNode } from "react";
import { actionButtonClass } from "./action-button";
import { Carousel } from "./carousel";
import { IconAction } from "./icon-action";
import { semanticIcons } from "./semantic-icons";

/* Every text editor is the same card: title, one row of tools, the text, one row of actions (#332).
 * An editor may offer fewer tools. It never styles them itself. */

export const editorCardClass = "min-w-0 rounded-2xl border border-border-control bg-surface has-[[data-editor-text]:focus]:border-fg-primary";
/** The writing surface. Put `data-editor-text` on the same element so the card shows its focus. */
export const editorTextClass = "w-full min-w-0 px-3 py-3 text-base leading-relaxed text-fg-primary focus:outline-none [overflow-wrap:anywhere]";
export const editorTitleClass = "min-h-12 w-full min-w-0 flex-1 rounded-2xl bg-transparent px-3 text-base font-semibold text-fg-primary placeholder:font-normal placeholder:text-fg-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring";
/** One tool. Tools that open something, such as a footnote, use this too. */
export const editorToolClass = `${actionButtonClass("quiet", true)} aria-pressed:before:bg-fg-primary/15 aria-expanded:before:bg-fg-primary/10`;

export type EditorTool = { label: string; icon: LucideIcon; active?: boolean; /** The text at the cursor cannot take it, such as a list in a table cell. */ unavailable?: boolean; toggle: () => void };

/** One row of tools, most used first. It scrolls sideways when it does not fit. */
export function EditorToolbar({ tools = [], disabled, children, className = "" }: { tools?: EditorTool[]; disabled?: boolean; children?: ReactNode; className?: string }) {
  return <div role="group" aria-label="Formatting controls" data-editor-toolbar className={`relative border-b border-border-subtle bg-surface ${className}`}>
    <Carousel label="tools" keepFocus>
      {tools.map(({ label, icon: Icon, active, unavailable, toggle }) => <button key={label} type="button" disabled={disabled || unavailable} aria-label={label} title={label} aria-pressed={active ?? false}
        className={editorToolClass} onMouseDown={event => event.preventDefault()} onClick={toggle}><Icon aria-hidden="true" className="size-5" /></button>)}
      {children}
    </Carousel>
  </div>;
}

/** One row: options and details first, then cancel, then save at the end. */
export function EditorFooter({ save, cancel, options, children }: {
  /** "Save commentary" */
  save: { /** For wording that goes to someone else. */ send?: boolean; label: string; pending: boolean; disabled?: boolean; onClick?: () => void };
  cancel?: { onClick: (event: MouseEvent<HTMLButtonElement>) => void; disabled?: boolean };
  options?: { label: string; open: boolean; controls: string; onToggle: () => void };
  children?: ReactNode;
}) {
  return <div data-studio-editor-actions className="flex min-w-0 items-center gap-1 rounded-b-2xl border-t border-border-subtle bg-surface">
    {options && <button type="button" aria-label={options.label} title={options.label} aria-expanded={options.open} aria-controls={options.controls} onClick={options.onToggle} className={editorToolClass}><semanticIcons.readerOptions aria-hidden="true" className="size-5" /></button>}
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 px-2 text-xs text-fg-secondary">{children}</div>
    {cancel && <button type="button" data-studio-cancel aria-label="Cancel" title="Cancel" disabled={cancel.disabled} onClick={cancel.onClick} className={editorToolClass}><X aria-hidden="true" className="size-5" /></button>}
    <IconAction action={save.send ? "send" : "save"} type={save.onClick ? "button" : "submit"} label={save.label} pending={save.pending} disabled={save.disabled} onClick={save.onClick} />
  </div>;
}
