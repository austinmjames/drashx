"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { loadEntryTags, type EntryTagsLoad } from "@/app/projects/[slug]/entry-tags-actions";
import { TAG_LENGTH, TAG_LIMIT, withTags } from "@/lib/entry-tags";
import { Skeleton } from "./skeleton";
import { StatusLine } from "./status-line";
import { TagBox } from "./tag-box";

/**
 * Private project tags inside an editor's options (#262). Nothing is requested
 * until those options open. `value` is null until someone changes the tags, and
 * the editor sends them only then.
 */
export function EntryTags({ kind, entry, value, onChange }: {
  kind: "commentary" | "article"; entry: number | null; value: string[] | null; onChange: (tags: string[] | null) => void;
}) {
  const { slug } = useParams<{ slug: string }>();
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
  const used = loaded?.state === "ready" ? loaded.used.filter(tag => !tags.some(own => own.toLowerCase() === tag.toLowerCase())) : [];
  return <div data-entry-tags role="group" aria-label="Tags" className="grid min-w-0 gap-1 text-sm sm:col-span-2">
    {loaded?.state !== "ready" && <p className="font-medium">Tags</p>}
    {loaded?.state === "failed" ? <StatusLine error>Tags couldn’t be loaded.</StatusLine> : !loaded ? <Skeleton className="h-11 rounded-3xl" /> : <TagBox noun="tag" tags={tags} limit={TAG_LIMIT} length={TAG_LENGTH} used={used} note="Only project members see tags."
        onAdd={typed => change(withTags(tags, typed))} onRemove={tag => change(tags.filter(other => other !== tag))} />}
  </div>;
}
