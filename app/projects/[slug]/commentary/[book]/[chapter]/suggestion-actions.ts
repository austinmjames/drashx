"use server";

import { commentaryDocument } from "@/lib/commentary-document";
import { suggestionStart } from "@/lib/commentary-suggestions";
import { commentaryContext, type CommentaryRoute } from "./context";

/** The note as it is now, for a member about to suggest an edit. Null when they may not, or it is switched off. */
export async function startSuggestion(route: CommentaryRoute, verse: number, entry: number) {
  if (![verse, entry].every(id => Number.isSafeInteger(id) && id > 0)) return null;
  const { supabase, project, chapter } = await commentaryContext(route);
  const { data: note } = await supabase.from("commentaries").select("id,verses!commentaries_verse_id_fkey!inner(chapter_id)")
    .eq("id", entry).eq("project_id", project.id).eq("verse_id", verse).eq("verses.chapter_id", chapter.id).maybeSingle();
  if (!note) return null;
  const { data, error } = await supabase.rpc("read_commentary_for_suggestion", { p_project: project.id, p_entry: entry });
  const start = error ? null : suggestionStart(data, commentaryDocument);
  if (!start) return null;
  const { endId, ...editor } = start;
  const { data: last } = endId ? await supabase.from("verses").select("number").eq("id", endId).maybeSingle() : { data: null };
  return { ...editor, end: last?.number as number | undefined };
}
