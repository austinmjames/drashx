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

  // PostgREST's nested token join scans enough rows to hit the statement timeout
  // for sparse matches. Use the indexed read-only lookup, returning one row per verse.
  const strong = token.lexiconId;
  const term = strong ?? token.lemma ?? token.surface;
  if (!term || term.length > 512) return unavailable;
  const expectedStrong = book.languageCode === "hbo" ? /^H[0-9]{1,6}$/u : /^G[0-9]{1,6}$/u;
  const kind = strong ? (expectedStrong.test(strong) ? "strong" : "lexicon") : token.lemma ? "lemma" : "surface";
  const {data, error} = await supabase.rpc("reader_word_reference_page", {
    p_kind:kind, p_term:term, p_language:book.languageCode, p_after:after,
  });
  if (error) throw new Error("Could not load indexed word occurrences.");
  const rows = data ?? [];
  const matches: WordReference[] = [];
  for (const row of (rows as {id:number;osis_id:string;original_text:string}[]).slice(0, size)) {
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
