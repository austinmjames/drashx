import "server-only";
import type { currentUser } from "@/lib/supabase/server";
import { DEFAULT_VERSE_NUMBERING, parseVerseNumbering } from "./verse-numbering";

type DB = NonNullable<Awaited<ReturnType<typeof currentUser>>["supabase"]>;

export async function readProjectVerseNumbering(db: DB, id: number) {
  const { data, error } = await db.from("project_verse_numbering").select("numbering").eq("project_id", id).maybeSingle();
  if (error && !["42P01", "PGRST205"].includes(error.code)) throw new Error("Project verse numbering could not be loaded.");
  return { available: !error, value: parseVerseNumbering(data?.numbering) ?? DEFAULT_VERSE_NUMBERING };
}
