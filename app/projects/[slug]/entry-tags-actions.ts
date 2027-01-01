"use server";

import { currentUser } from "@/lib/supabase/server";

export type EntryTagsLoad = { state: "ready"; tags: string[]; used: string[] } | { state: "off" } | { state: "failed" };

/** One entry's tags and the ones already used in its project. Row security limits both to project members. */
export async function loadEntryTags(slug: string, kind: "commentary" | "article", entry: number | null): Promise<EntryTagsLoad> {
  if (typeof slug !== "string" || !/^[a-z0-9-]{1,100}$/.test(slug) || (kind !== "commentary" && kind !== "article")
    || (entry !== null && !(Number.isSafeInteger(entry) && entry > 0))) return { state: "failed" };
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return { state: "failed" };
  const { data: project } = await supabase.from("projects").select("id").eq("slug", slug).maybeSingle();
  if (!project) return { state: "failed" };
  const [used, own] = await Promise.all([
    supabase.from("project_entry_tags").select("tag").eq("project_id", project.id).order("tag").limit(1000),
    entry === null ? null : supabase.from("project_entry_tags").select("tag").eq("project_id", project.id)
      .eq(kind === "article" ? "article_id" : "commentary_id", entry).order("tag"),
  ]);
  const error = used.error ?? own?.error;
  if (error) return { state: ["42P01", "PGRST205"].includes(error.code) ? "off" : "failed" };
  const unique = new Map((used.data ?? []).map(row => [row.tag.toLowerCase(), row.tag] as const));
  return { state: "ready", tags: (own?.data ?? []).map(row => row.tag), used: [...unique.values()] };
}
