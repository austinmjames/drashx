"use client";

import { LoaderCircle } from "lucide-react";
import type { ComponentPropsWithRef } from "react";
import { useFormStatus } from "react-dom";
import { actionButtonClass } from "./action-button";
import { semanticIcons } from "./semantic-icons";

/** The pill every search box shares, the top bar included. */
export const searchPillClass = "flex min-h-11 min-w-0 items-center rounded-full border border-border-control bg-surface focus-within:border-focus-ring focus-within:ring-1 focus-within:ring-focus-ring";

type SearchFieldProps = Omit<ComponentPropsWithRef<"input">, "className" | "aria-label" | "type"> & {
  /** Read aloud. The placeholder is what people see, so it should say the same or give an example. */
  label: string;
  /** Results change while typing, so there is nothing to press. */
  live?: boolean;
  pending?: boolean;
  /** Not enough typed to search. */
  blocked?: boolean;
  /** Layout only, such as "flex-1". */
  className?: string;
};

/** One search box for the whole site: a pill with the magnifier at its end (#332). Put it in a form with `role="search"`, or pass `live`. */
export function SearchField({ label, live = false, pending = false, blocked = false, className = "", placeholder = label, ...input }: SearchFieldProps) {
  const form = useFormStatus(), busy = pending || (!live && form.pending), Icon = busy ? LoaderCircle : semanticIcons.search;
  const icon = <Icon aria-hidden="true" className={`size-5 shrink-0 ${busy ? "motion-safe:animate-spin" : ""}`} />;
  return <div data-search-field className={`${searchPillClass} ${className}`}>
    <input dir="auto" autoComplete="off" spellCheck={false} enterKeyHint="search" maxLength={100} {...input} type="search" aria-label={label} placeholder={placeholder}
      className="min-h-11 min-w-0 flex-1 rounded-full bg-transparent ps-4 text-base text-fg-primary outline-none placeholder:text-fg-secondary" />
    {live ? <span className="grid size-11 shrink-0 place-items-center text-fg-secondary">{icon}</span>
      : <button type="submit" aria-label="Search" title="Search" aria-busy={busy || undefined} disabled={blocked} className={actionButtonClass("quiet", true)}>{icon}</button>}
    <span role="status" className="sr-only">{busy ? "Searching…" : ""}</span>
  </div>;
}
