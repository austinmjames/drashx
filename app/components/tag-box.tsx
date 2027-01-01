"use client";

import { X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { accountControlClass } from "./account-fields";
import { infoPillClass } from "./neutral-pill";

/** A list of removable tags with a field that adds to it on Enter, on a comma, or when someone leaves the field. */
export function TagBox({ noun, mark = "", tags, limit, length, used = [], note, onAdd, onRemove }: {
  /** What one of them is called, in lower case. */
  noun: "tag" | "hashtag"; mark?: "#" | ""; tags: readonly string[]; limit: number; length: number;
  /** Earlier tags to offer while typing. */
  used?: readonly string[]; note: string; onAdd: (typed: string) => void; onRemove: (tag: string) => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState("");
  const full = tags.length >= limit;
  function add(value: string) {
    if (!value.trim()) return;
    onAdd(value);
    setTyped("");
  }
  return <>
    <label id={`${id}-label`} htmlFor={id} className="font-medium">{noun === "tag" ? "Tags" : "Hashtags"}</label>
    {tags.length > 0 && <ul aria-labelledby={`${id}-label`} className="flex min-w-0 flex-wrap gap-x-2">
      {tags.map(tag => <li key={tag} className="min-w-0 max-w-full">
        <button type="button" aria-label={`Remove ${noun} ${tag}`} title={`Remove ${noun}`} className="group flex min-h-11 min-w-11 max-w-full items-center rounded-full focus-visible:outline-2 focus-visible:outline-focus-ring"
          onClick={() => { onRemove(tag); input.current?.focus({ preventScroll: true }); }}>
          <span className={`${infoPillClass} min-w-0 group-hover:bg-md-surface-high`}><bdi className="truncate">{mark}{tag}</bdi><X aria-hidden="true" className="size-4 shrink-0 text-fg-secondary" /></span>
        </button>
      </li>)}
    </ul>}
    <input ref={input} id={id} list={used.length ? `${id}-used` : undefined} dir="auto" autoComplete="off" enterKeyHint="done" maxLength={length} value={typed} readOnly={full}
      placeholder={full ? `Up to ${limit} ${noun}s` : `Add a ${noun}`} aria-describedby={`${id}-note`} className={`${accountControlClass} [&::-webkit-calendar-picker-indicator]:hidden!`}
      onChange={event => { if (event.target.value.includes(",")) add(event.target.value); else setTyped(event.target.value); }}
      onBlur={() => add(typed)} onKeyDown={event => { if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); add(typed); } }} />
    {used.length > 0 && <datalist id={`${id}-used`}>{used.map(tag => <option key={tag} value={tag} />)}</datalist>}
    <p id={`${id}-note`} className="text-xs text-fg-secondary">{note}</p>
  </>;
}
