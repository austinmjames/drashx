import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Importing into a project is a Pro feature. The database decides, and refuses an import without it.
 * Null when that could not be checked. */
export async function loadImportPro(db: SupabaseClient, project: number): Promise<boolean | null> {
  const { data, error } = await db.rpc("project_import_pro", { p_project: project });
  return error || typeof data !== "boolean" ? null : data;
}
