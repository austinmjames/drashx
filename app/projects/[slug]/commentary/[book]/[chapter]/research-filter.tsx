"use client";

import { useCallback, useId, useState, useSyncExternalStore } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { ChoiceChips } from "@/app/components/choice-chips";
import { semanticIcons } from "@/app/components/semantic-icons";
import { Switch } from "@/app/components/switch";
import type { RelatedCollection } from "@/lib/related-passage-collection";

const kinds = [{ value: "person", label: "People" }, { value: "place", label: "Places" }, { value: "event", label: "Events" }, { value: "passage", label: "Related passages" }] as const;
export type ResearchKind = (typeof kinds)[number]["value"];
const key = "drashx:research-kinds", none = "", listeners = new Set<() => void>();
let chosen: string | undefined;
const read = () => { if (chosen === undefined) try { chosen = localStorage.getItem(key) ?? none; } catch { chosen = none; } return chosen; };
const listen = (heard: () => void) => { listeners.add(heard); return () => { listeners.delete(heard); }; };

/** The kinds of research picked last on this device. None means all of them. */
export function useResearchKinds(): [readonly ResearchKind[], (next: readonly ResearchKind[]) => void] {
  const saved = useSyncExternalStore(listen, read, () => none).split(",");
  return [kinds.flatMap(({ value }) => saved.includes(value) ? [value] : []), useCallback(next => { chosen = next.join(","); try { localStorage.setItem(key, chosen); } catch { /* Kept until the page closes. */ } listeners.forEach(tell => tell()); }, [])];
}

let widened: RelatedCollection | undefined;
/** The religion the research is limited to, and whether the reader asked to see the others too. That lasts until the page is left or the religion changes. */
export function useResearchScope(own?: RelatedCollection) {
  const wide = useSyncExternalStore(listen, () => Boolean(own) && widened === own, () => false);
  return { scope: wide ? "all" as const : own, others: own && { wide, setWide: (next: boolean) => { widened = next ? own : undefined; listeners.forEach(tell => tell()); } } };
}

/** The Research tab's title row, with its filter on the right (AUS-301). */
export function ResearchHeading({ title, value, others, onChange }: { title: string; /** Absent when no religion limits the research. */ others?: { wide: boolean; setWide: (wide: boolean) => void }; value: readonly ResearchKind[]; onChange: (next: readonly ResearchKind[]) => void }) {
  const on = value.length + Number(others?.wide ?? false), [open, setOpen] = useState(false), id = useId(), FilterIcon = semanticIcons.filter;
  return <div className="grid min-w-0 gap-1">
    <div className="flex min-w-0 items-center justify-between gap-2">
      <h3 className="min-w-0 font-display text-base font-semibold wrap-anywhere">{title}</h3>
      <button type="button" aria-expanded={open} aria-controls={id} aria-label={`Filter research${on ? `, ${on} on` : ""}`} title="Filter" onClick={() => setOpen(before => !before)} className={actionButtonClass("quiet", true)}>
        <FilterIcon aria-hidden="true" strokeWidth={1.5} className="size-5" />
        {on > 0 && <span aria-hidden="true" className="absolute end-0 top-0 grid size-5 place-items-center rounded-full bg-inverted text-xs text-fg-inverted">{on}</span>}
      </button>
    </div>
    <div id={id} hidden={!open}><ChoiceChips label="Show" all="All" value={value} options={kinds} onChange={onChange} />{others && <Switch label="Include other religions" checked={others.wide} onChange={others.setWide} />}</div>
  </div>;
}
