"use client";
import { Check, CircleCheck, MessageCircle } from "lucide-react";
import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import type { ActionConfirmation } from "./action-confirmation";
import { infoPillClass } from "./neutral-pill";

type Section = "open" | "resolved";
const toggle = "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3 text-sm text-fg-secondary-elevated hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-focus-ring aria-expanded:bg-md-secondary-container aria-expanded:text-md-on-secondary-container";

/** Replies behind two quiet toggles, open and resolved, each with its count. One list
 * shows at a time. `collapsible` starts closed; otherwise the open list is the resting view. */
export function ReplySections({ count, resolvedCount, noun = ["reply", "replies"], emptyLabel, collapsible = false, open, resolved }: {
  count: number; resolvedCount: number; noun?: readonly [string, string]; emptyLabel?: string; collapsible?: boolean; open: ReactNode; resolved: ReactNode;
}) {
  const [chosen, setChosen] = useState<Section | null>(collapsible ? null : "open");
  const id = useId(), root = useRef<HTMLDivElement>(null), used = useRef(false), previous = useRef(resolvedCount);
  // Nothing left in the resolved list: rest on the open one, and stay there next time.
  if (chosen === "resolved" && !resolvedCount) setChosen("open");
  const shown = chosen;
  const label = (n: number, kind = "") => `${n} ${kind}${noun[n === 1 ? 0 : 1]}`;
  const choose = (section: Section) => setChosen(shown === section ? (collapsible ? null : "open") : section);
  // Resolving or reopening moves the row to the other list. Keep the keyboard here, not at the top of the page.
  useEffect(() => {
    if (previous.current === resolvedCount) return;
    previous.current = resolvedCount;
    if (used.current && document.activeElement === document.body) root.current?.querySelector<HTMLElement>("button[aria-expanded=true]")?.focus({ preventScroll: true });
    used.current = false;
  }, [resolvedCount]);
  return <div ref={root} data-reply-sections onClickCapture={() => { used.current = true; }}>
    {(collapsible || count + resolvedCount > 0) && <div className="flex items-center gap-1">
      <button type="button" className={toggle} aria-expanded={shown === "open"} aria-controls={`${id}-open`} aria-label={label(count)} title={label(count)} onClick={() => choose("open")}>
        <MessageCircle aria-hidden="true" className="size-4" /><span aria-hidden="true">{count || emptyLabel || 0}</span></button>
      {resolvedCount > 0 && <button type="button" className={toggle} aria-expanded={shown === "resolved"} aria-controls={`${id}-resolved`} aria-label={label(resolvedCount, "resolved ")} title={label(resolvedCount, "resolved ")} onClick={() => choose("resolved")}>
        <CircleCheck aria-hidden="true" className="size-4" /><span aria-hidden="true">{resolvedCount}</span></button>}
    </div>}
    <div id={`${id}-open`} data-reply-section="open" hidden={shown !== "open"}>{open}</div>
    {resolvedCount > 0 && <div id={`${id}-resolved`} data-reply-section="resolved" hidden={shown !== "resolved"}>{resolved}</div>}
  </div>;
}

/** Marks a resolved reply. As a button it asks first, then marks it unresolved; without permission it is only a label. */
export function ResolvedPill({ button, ...props }: { button?: boolean } & Pick<ComponentProps<"button">, "type" | "disabled" | "onClick">) {
  const face = <span className={infoPillClass}><Check aria-hidden="true" className="size-4 text-status-confirm" />Resolved</span>;
  return button ? <button {...props} aria-label="Resolved, mark as unresolved" title="Mark as unresolved" className="inline-flex min-h-11 shrink-0 items-center rounded-full hover:opacity-80 focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-45">{face}</button> : face;
}
export const unresolveConfirmation: ActionConfirmation = { title: "Do you want to mark this as unresolved?", description: "It returns to the open replies, with everything under it.", action: "Mark as unresolved" };

/** One line of the message a resolved subreply answered, since that message stays in the open list. */
export function ReplyContext({ body }: { body?: string }) {
  return body ? <p dir="auto" data-reply-context className="truncate border-s-2 border-border-control ps-2 text-xs text-fg-secondary">{body}</p> : null;
}

/** Shows the list that holds a linked reply. False while it is still opening. */
export function revealReply(reply: HTMLElement): boolean {
  const section = reply.closest<HTMLElement>("[data-reply-section]");
  if (!section?.hidden) return true;
  document.querySelector<HTMLElement>(`button[aria-controls="${CSS.escape(section.id)}"]`)?.click();
  return false;
}
