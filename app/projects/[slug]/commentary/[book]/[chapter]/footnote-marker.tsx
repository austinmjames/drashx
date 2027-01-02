"use client";

import type { MouseEvent } from "react";
import { focusInCommentaryPane } from "./commentary-pane-focus";

/** A footnote number in the text. In the commentary panel it moves to the note without moving the reader; elsewhere it is an
 * ordinary link. A page link would scroll everything around the note, including the reader. */
export function FootnoteMarker({ anchor, number }: { anchor: string; number: number }) {
  const id = `${anchor}-fn-${number}`;
  function follow(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const note = event.currentTarget.closest(".studio-commentary-surface")?.querySelector<HTMLElement>(`[id="${CSS.escape(id)}"]`);
    if (!note) return;
    event.preventDefault();
    focusInCommentaryPane(note);
  }
  return <a href={`#${id}`} onClick={follow} aria-label={`Footnote ${number}`}
    className="mx-0.5 whitespace-nowrap rounded bg-surface-elevated px-1 font-mono text-sm font-semibold focus-visible:outline-2 focus-visible:outline-focus-ring">{`{${number}}`}</a>;
}
