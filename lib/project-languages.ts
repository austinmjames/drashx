import type { SupabaseClient } from "@supabase/supabase-js";
import { canonicalLanguageTag, englishLanguage, languageName } from "./language-availability";

export type ProjectLanguage = { tag: string; verses: number };
export type ProjectLanguages = { canManage: boolean; canTranslate: boolean; languages: ProjectLanguage[] };
export type LanguageVerse = { verseId: number; body: string; revision: number };
export type BackTranslation = LanguageVerse & { /** The wording it was written from. */ source: string };
export type SavedVerse = { body: string; revision: number; /** Someone else saved first; this is their wording and nothing was written. */ changed?: boolean; source?: string };
export const LANGUAGE_VERSE_LIMIT = 8000;

/** Offered when adding a language. The names come from the browser's language data. */
const OFFERED = ["af", "sq", "am", "ar", "hy", "az", "eu", "be", "bn", "bs", "bg", "my", "ca", "ceb", "zh-Hans", "zh-Hant", "hr", "cs", "da", "nl", "et", "fil", "fi", "fr", "gl", "ka", "de", "el", "gu", "ht", "ha", "he", "hi", "hu", "is", "ig", "id", "ga", "it", "ja", "kn", "kk", "km", "rw", "ko", "ku", "ky", "lo", "la", "lv", "lt", "mk", "mg", "ms", "ml", "mr", "mn", "ne", "no", "ps", "fa", "pl", "pt-BR", "pt-PT", "pa", "ro", "ru", "sr", "sn", "si", "sk", "sl", "so", "es", "sw", "sv", "ta", "te", "th", "ti", "tr", "tk", "uk", "ur", "uz", "vi", "cy", "xh", "yi", "yo", "zu"];
export const offeredLanguages = (used: readonly string[]) => OFFERED.filter(tag => !used.includes(tag)).map(tag => ({ value: tag, label: languageName(tag) })).sort((a, b) => a.label.localeCompare(b.label, "en"));
/** The same shape the database accepts, in the usual casing. English stays the project's main translation. */
export function projectLanguageTag(value: unknown): string | null {
  const tag = canonicalLanguageTag(value);
  return tag && !englishLanguage(tag) && /^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|\d{3}))?$/u.test(tag) ? tag : null;
}

/** null means the feature is off, its migration is missing, or it could not be read. */
export async function listProjectLanguages(db: SupabaseClient, project: number): Promise<ProjectLanguages | null> {
  const { data, error } = await db.rpc("list_project_languages", { p_project: project });
  return error || !data ? null : data as ProjectLanguages;
}
export async function readLanguageVerses(db: SupabaseClient, project: number, tag: string, book: number, chapter?: number): Promise<LanguageVerse[] | null> {
  const { data, error } = await db.rpc("read_language_verses", { p_project: project, p_tag: tag, p_book: book, p_chapter: chapter ?? null });
  return error || !Array.isArray(data) ? null : data as LanguageVerse[];
}
/** null means it could not be read, or its migration is not applied yet. */
export async function readBackTranslations(db: SupabaseClient, project: number, tag: string, book: number, chapter: number): Promise<BackTranslation[] | null> {
  const { data, error } = await db.rpc("read_back_translations", { p_project: project, p_tag: tag, p_book: book, p_chapter: chapter });
  return error || !Array.isArray(data) ? null : data as BackTranslation[];
}
