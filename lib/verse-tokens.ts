import { createClient } from "@supabase/supabase-js";
import { repairGlossSpacing } from "@/lib/gloss-spacing";
import type { LexiconToken } from "@/lib/lexicon-types";
import { findCatalogBook } from "@/lib/scripture";
import { supabaseEnv } from "@/lib/supabase/env";

function textOrNull(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function loadVerseTokens(osisId: string): Promise<LexiconToken[]> {
  const { url, key, configured } = supabaseEnv();
  if (!configured) return [];
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const verse = await supabase.from("verses").select("id").eq("osis_id", osisId).maybeSingle();
  if (verse.error) throw new Error(verse.error.message);
  if (!verse.data) return [];

  const tokens = await supabase
    .from("verse_tokens")
    .select(TOKEN_COLUMNS)
    .eq("verse_id", verse.data.id)
    .order("position");
  if (tokens.error) throw new Error(tokens.error.message);

  return (tokens.data ?? []).map(tokenFromRow);
}

function tokenFromRow(row: Record<string, unknown>): LexiconToken {
  return {
    position: Number(row.position),
    surface: String(row.surface ?? ""),
    lemma: textOrNull(row.lemma),
    root: textOrNull(row.root),
    prefixes: textOrNull(row.prefixes),
    suffixes: textOrNull(row.suffixes),
    partOfSpeech: textOrNull(row.part_of_speech),
    gender: textOrNull(row.gender),
    number: textOrNull(row.number),
    person: textOrNull(row.person),
    tenseOrStem: textOrNull(row.tense_or_stem),
    gloss: repairGlossSpacing(textOrNull(row.gloss)),
    lexiconId: textOrNull(row.lexicon_id),
    morphCode: textOrNull(row.morph_code),
  };
}

const TOKEN_COLUMNS =
  "position, surface, lemma, root, prefixes, suffixes, part_of_speech, gender, number, person, tense_or_stem, gloss, lexicon_id, morph_code";

/** Tokens for every verse in one chapter, keyed by verse osis id. */
export async function loadChapterTokens(bookParam: string, chapter: number): Promise<Record<string, LexiconToken[]>> {
  const book = findCatalogBook(bookParam);
  if (!book || !Number.isInteger(chapter) || chapter < 1 || !book.chapters.includes(chapter)) return {};
  const { url, key, configured } = supabaseEnv();
  if (!configured) return {};
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const verses = await supabase
    .from("verses")
    .select("id, osis_id")
    .like("osis_id", `${book.osis}.${chapter}.%`);
  if (verses.error) throw new Error(verses.error.message);
  const rows = verses.data ?? [];
  if (rows.length === 0) return {};

  const ids = rows.map((row) => row.id);
  const tokens = await supabase
    .from("verse_tokens")
    .select(`verse_id, ${TOKEN_COLUMNS}`)
    .in("verse_id", ids)
    .order("position");
  if (tokens.error) throw new Error(tokens.error.message);

  const osisById = new Map(rows.map((row) => [Number(row.id), String(row.osis_id)]));
  const grouped: Record<string, LexiconToken[]> = {};
  for (const row of rows) grouped[String(row.osis_id)] = [];
  for (const row of tokens.data ?? []) {
    const osisId = osisById.get(Number(row.verse_id));
    if (!osisId) continue;
    grouped[osisId].push(tokenFromRow(row as Record<string, unknown>));
  }
  return grouped;
}
