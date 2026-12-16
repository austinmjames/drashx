import "server-only";

import { createClient } from "@supabase/supabase-js";
import { findCatalogBook, publicReferenceVerse } from "@/lib/scripture";
import { supabaseEnv } from "@/lib/supabase/env";
import { loadVerseTokens } from "@/lib/verse-tokens";
import type { WordReference, WordReferencePage } from "@/lib/word-references";

const size = 20;

export async function loadWordReferences(osis: string, position: number, after: number): Promise<WordReferencePage> {
  const { url, key, configured } = supabaseEnv();
  const unavailable = { indexed: false, matches: [], next: null };
  const book = findCatalogBook(osis.split(".")[0]);
  if (!configured || !book || (book.languageCode !== "hbo" && book.languageCode !== "grc")) return unavailable;
  const token = (await loadVerseTokens(osis)).find(item => item.position === position);
  if (!token) return unavailable;
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  // Start from verses so repeated matches in one verse are not repeated in the results.
  // Only the public text and token tables participate; project edits never enter snippets.
  let query = supabase.from("verses")
    .select("id,osis_id,original_text,verse_tokens!inner(),chapters!inner(books!inner(works!inner()))")
    .eq("chapters.books.works.language_code", book.languageCode)
    .gt("id", after).order("id").limit(size + 1);
  const strong = token.lexiconId;
  if (strong && /^[HG]\d{1,6}$/.test(strong)) {
    // Source tokens merged by a maqqef can contain multiple IDs separated by this delimiter.
    query = query.or(
      `lexicon_id.eq.${strong},lexicon_id.like.${strong} · *,lexicon_id.like.* · ${strong},lexicon_id.like.* · ${strong} · *`,
      { referencedTable: "verse_tokens" },
    );
  } else if (strong) {
    query = query.eq("verse_tokens.lexicon_id", strong);
  } else if (token.lemma) {
    query = query.eq("verse_tokens.lemma", token.lemma);
  } else if (token.surface) {
    query = query.eq("verse_tokens.surface", token.surface);
  } else {
    return unavailable;
  }

  const { data, error } = await query;
  if (error) throw new Error("Could not load indexed word occurrences.");
  const rows = data ?? [];
  const matches: WordReference[] = [];
  for (const row of rows.slice(0, size)) {
    const parts = /^([A-Za-z0-9]+)\.(\d+)\.(\d+)$/.exec(String(row.osis_id));
    if (!parts) continue;
    const matchBook = findCatalogBook(parts[1]);
    if (!matchBook || matchBook.languageCode !== book.languageCode) continue;
    const chapter = Number(parts[2]), verse = Number(parts[3]);
    const bundledVerse = publicReferenceVerse(matchBook, chapter, verse);
    matches.push({
      osisId: String(row.osis_id), book: matchBook.slug, title: matchBook.title, chapter, verse,
      original: String(row.original_text ?? "").trim() || bundledVerse?.original || "",
      translation: bundledVerse?.translation || "",
      translationTitle: matchBook.translationTitle,
      lang: book.languageCode === "hbo" ? "he" : "grc",
    });
  }
  return {
    indexed: true,
    matches,
    next: rows.length > size ? Number(rows[size - 1].id) : null,
  };
}
