"use server";

import { revalidatePath } from "next/cache";
import { isVerseMarkKind } from "@/lib/personal-marks";
import { currentUser } from "@/lib/supabase/server";

export type VerseMarkState = { signedIn: boolean; bookmark: boolean; highlight: boolean; unavailable?: boolean };

export async function readVerseMarks(osisIds: string[]): Promise<Record<string, VerseMarkState>> {
  const ids = [...new Set(osisIds.filter((id) => /^[A-Za-z0-9]+\.\d+\.\d+$/.test(id)))].slice(0, 200);
  const empty = Object.fromEntries(ids.map((id) => [id, { signedIn: false, bookmark: false, highlight: false }]));
  const { supabase, user } = await currentUser();
  if (!supabase || !user || ids.length === 0) return empty;
  const verses = await supabase.from("verses").select("id, osis_id").in("osis_id", ids);
  if (verses.error || !verses.data) return Object.fromEntries(ids.map((id) => [id, { signedIn: true, bookmark: false, highlight: false, unavailable: true }]));
  const marks = await supabase.from("personal_verse_marks").select("verse_id, kind").eq("user_id", user.id).in("verse_id", verses.data.map((row) => row.id));
  if (marks.error) return Object.fromEntries(ids.map((id) => [id, { signedIn: true, bookmark: false, highlight: false, unavailable: true }]));
  const byVerse = new Map(verses.data.map((row) => [Number(row.id), String(row.osis_id)]));
  const state = Object.fromEntries(ids.map((id) => [id, { signedIn: true, bookmark: false, highlight: false }])) as Record<string, VerseMarkState>;
  for (const mark of marks.data ?? []) {
    const osis = byVerse.get(Number(mark.verse_id));
    if (!osis || !state[osis]) continue;
    if (mark.kind === "bookmark") state[osis].bookmark = true;
    if (mark.kind === "highlight") state[osis].highlight = true;
  }
  return state;
}

export async function toggleVerseMark(osisId: string, kind: string): Promise<VerseMarkState> {
  if (!isVerseMarkKind(kind) || !/^[A-Za-z0-9]+\.\d+\.\d+$/.test(osisId)) {
    return { signedIn: false, bookmark: false, highlight: false, unavailable: true };
  }
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return { signedIn: false, bookmark: false, highlight: false };
  const verse = await supabase.from("verses").select("id").eq("osis_id", osisId).maybeSingle();
  if (verse.error || !verse.data) return { signedIn: true, bookmark: false, highlight: false, unavailable: true };
  const existing = await supabase.from("personal_verse_marks").select("id").eq("user_id", user.id).eq("verse_id", verse.data.id).eq("kind", kind).maybeSingle();
  if (existing.error) return { signedIn: true, bookmark: false, highlight: false, unavailable: true };
  const write = existing.data
    ? await supabase.from("personal_verse_marks").delete().eq("id", existing.data.id).eq("user_id", user.id)
    : await supabase.from("personal_verse_marks").insert({ user_id: user.id, verse_id: verse.data.id, kind });
  if (write.error) return { signedIn: true, bookmark: false, highlight: false, unavailable: true };
  revalidatePath("/bookmarks");
  const next = await readVerseMarks([osisId]);
  return next[osisId] ?? { signedIn: true, bookmark: false, highlight: false };
}
