import { createClient } from "@supabase/supabase-js";
import { interlinearLabel } from "@/lib/interlinear-labels.server";
import { repairGlossSpacing } from "@/lib/gloss-spacing";
import type { LexiconToken } from "@/lib/lexicon-types";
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
  // Anchor on the unique OSIS index; PostgREST embeds the existing public
  // token relation in position order. This avoids a second network round trip
  // without loading a chapter's unrelated tokens or changing access/cache rules.
  const verse = await supabase
    .from("verses")
    .select("verse_tokens(position, surface, lemma, root, prefixes, suffixes, part_of_speech, gender, number, person, tense_or_stem, gloss, lexicon_id, morph_code)")
    .eq("osis_id", osisId)
    .order("position", { referencedTable: "verse_tokens" })
    .maybeSingle();
  if (verse.error) throw new Error(verse.error.message);

  return (verse.data?.verse_tokens ?? []).map((row) => ({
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
    interlinearGloss: interlinearLabel(textOrNull(row.lexicon_id), repairGlossSpacing(textOrNull(row.gloss))),
    lexiconId: textOrNull(row.lexicon_id),
    morphCode: textOrNull(row.morph_code),
  }));
}
