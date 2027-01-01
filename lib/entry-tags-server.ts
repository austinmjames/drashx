import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Tags are saved after the text, so a failure here never loses writing. */
export async function saveEntryTags(db: SupabaseClient, kind: "commentary" | "article", entry: unknown, tags: string[] | null): Promise<boolean> {
  if (!tags) return true;
  if (typeof entry !== "number" || !Number.isSafeInteger(entry)) return false;
  const { error } = await db.rpc("set_project_entry_tags", { p_kind: kind, p_entry: entry, p_tags: tags });
  return !error;
}
