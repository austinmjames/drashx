"use server";

import { commentaryContext, type CommentaryRoute } from "./context";

// The event is only an invalidation signal; authorization and order come from this read.
export async function readCommentaryOrder(route: CommentaryRoute, verse: number): Promise<number[] | null> {
  if (!Number.isSafeInteger(verse) || verse < 1) return null;
  const { supabase, project, chapter } = await commentaryContext(route);
  const { data: source, error: sourceError } = await supabase.from("verses").select("id")
    .eq("id", verse).eq("chapter_id", chapter.id).maybeSingle();
  if (sourceError || !source) return null;
  const { data, error } = await supabase.from("commentaries").select("id")
    .eq("project_id", project.id).eq("verse_id", verse).order("sort_order").order("id").limit(500);
  return error || !data ? null : data.map(row => row.id as number);
}
