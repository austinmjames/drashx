"use client";

import { X } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { loadEntryTags, type EntryTagsLoad } from "@/app/projects/[slug]/entry-tags-actions";
import { TAG_LENGTH, TAG_LIMIT, withTags } from "@/lib/entry-tags";
import { accountControlClass } from "./account-fields";
import { infoPillClass } from "./neutral-pill";
import { Skeleton } from "./skeleton";
import { StatusLine } from "./status-line";

/**
 * Private project tags inside an editor's options (#262). Nothing is requested
 * until those options open. `value` is null until someone changes the tags, and
 * the editor sends them only then.
 */
export function EntryTags({ kind, entry, value, onChange }: {
  kind: "commentary" | "article"; entry: number | null; value: string[] | null; onChange: (tags: string[] | null) => void;
}) {
  const { slug } = useParams<{ slug: string }>();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState("");
  const [loaded, setLoaded] = useState<EntryTagsLoad>();
  useEffect(() => {
    let left = false;
    loadEntryTags(slug, kind, entry).catch(() => ({ state: "failed" as const })).then(next => { if (!left) setLoaded(next); });
    return () => { left = true; };
  }, [slug, kind, entry]);

  if (loaded?.state === "off") return null;
  const saved = loaded?.state === "ready" ? loaded.tags : [];
  const tags = value ?? saved;
  const change = (next: string[]) => onChange(next.length === saved.length && next.every((tag, index) => tag === saved[index]) ? null : next);
  function add() {
    if (!typed.trim()) return;
    change(withTags(tags, typed));
    setTyped("");
  }
  const used = loaded?.state === "ready" ? loaded.used.filter(tag => !tags.some(own => own.toLowerCase() === tag.toLowerCase())) : [];
  return <div data-entry-tags role="group" aria-labelledby={`${id}-label`} className="grid min-w-0 gap-1 text-sm sm:col-span-2">
    <label id={`${id}-label`} htmlFor={id} className="font-medium">Tags</label>
    {loaded?.state === "failed" ? <StatusLine error>Tags couldn’t be loaded.</StatusLine> : !loaded ? <Skeleton className="h-11 rounded-3xl" /> : <>
      {tags.length > 0 && <ul className="flex min-w-0 flex-wrap gap-x-2">
        {tags.map(tag => <li key={tag} className="min-w-0 max-w-full">
          <button type="button" aria-label={`Remove tag ${tag}`} title="Remove tag" className="group flex min-h-11 min-w-11 max-w-full items-center rounded-full focus-visible:outline-2 focus-visible:outline-focus-ring"
            onClick={() => { change(tags.filter(other => other !== tag)); input.current?.focus({ preventScroll: true }); }}>
            <span className={`${infoPillClass} min-w-0 group-hover:bg-md-surface-high`}><bdi className="truncate">{tag}</bdi><X aria-hidden="true" className="size-4 shrink-0 text-fg-secondary" /></span>
          </button>
        </li>)}
      </ul>}
      <input ref={input} id={id} list={`${id}-used`} dir="auto" autoComplete="off" enterKeyHint="done" maxLength={TAG_LENGTH} value={typed} readOnly={tags.length >= TAG_LIMIT}
        placeholder={tags.length >= TAG_LIMIT ? `Up to ${TAG_LIMIT} tags` : "Add a tag"} aria-describedby={`${id}-note`} className={`${accountControlClass} [&::-webkit-calendar-picker-indicator]:hidden!`}
        onChange={event => { if (event.target.value.includes(",")) { change(withTags(tags, event.target.value)); setTyped(""); } else setTyped(event.target.value); }}
        onBlur={add} onKeyDown={event => { if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); add(); } }} />
      <datalist id={`${id}-used`}>{used.map(tag => <option key={tag} value={tag} />)}</datalist>
      <p id={`${id}-note`} className="text-xs text-fg-secondary">Only project members see tags.</p>
    </>}
  </div>;
}
