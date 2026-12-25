"use server";
import { LANGUAGE_VERSE_LIMIT, listProjectLanguages, projectLanguageTag, type ProjectLanguage, type SavedVerse } from "@/lib/project-languages";
import { currentUser } from "@/lib/supabase/server";

const id = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0;
const failed = "This was not saved. Try again.";
async function call(project: number, name: string, values: Record<string, unknown>) {
  const { supabase, user } = await currentUser();
  return supabase && user && id(project) ? { db: supabase, ...await supabase.rpc(name, { p_project: project, ...values }) } : null;
}

export async function addLanguage(project: number, value: string): Promise<{ error?: string }> {
  const tag = projectLanguageTag(value);
  if (!tag) return { error: "Choose a language." };
  const result = await call(project, "add_project_language", { p_tag: tag });
  if (result && !result.error) return {};
  return { error: result?.error?.code === "42501" ? "Only project editors can add a language." : result?.error?.code === "54000" ? "A project can have up to 20 languages." : failed };
}

/** `verses` is the number the person was shown before agreeing, so work added since is never deleted unseen. */
export async function removeLanguage(project: number, value: string, verses: number): Promise<{ error?: string; languages?: ProjectLanguage[] }> {
  const tag = projectLanguageTag(value);
  if (!tag || !Number.isSafeInteger(verses) || verses < 0) return { error: "Choose a language." };
  const result = await call(project, "remove_project_language", { p_tag: tag, p_verses: verses });
  if (result && !result.error && result.data === true) return {};
  if (result && !result.error) return { error: "The translated verses changed since you opened this page. Nothing was deleted. Check the new number and try again.", languages: (await listProjectLanguages(result.db, project))?.languages };
  return { error: result?.error?.code === "42501" ? "Only project editors can delete a language." : "The language was not deleted. Try again." };
}

/** With `source`, saves the back-translation written from that wording; without it, the translation itself. */
export async function saveLanguageVerse(project: number, value: string, verse: number, revision: number, body: string, source?: string): Promise<{ saved?: SavedVerse; error?: string }> {
  const tag = projectLanguageTag(value);
  if (!tag || !id(verse) || !Number.isSafeInteger(revision) || revision < 0 || typeof body !== "string" || (source !== undefined && (typeof source !== "string" || source.length > LANGUAGE_VERSE_LIMIT))) return { error: failed };
  const text = body.normalize("NFC").replace(/\r\n?/gu, "\n").trim();
  if (text.length > LANGUAGE_VERSE_LIMIT) return { error: `Shorten this verse to ${LANGUAGE_VERSE_LIMIT.toLocaleString("en")} characters.` };
  const values = { p_tag: tag, p_verse: verse, p_revision: revision, p_body: text };
  const result = source === undefined ? await call(project, "save_language_verse", values) : await call(project, "save_back_translation", { ...values, p_source: source });
  if (result && !result.error && result.data) return { saved: result.data as SavedVerse };
  return { error: result?.error?.code === "42501" ? "You can no longer translate in this project." : result?.error?.code === "P0002" ? "This language was deleted from the project." : result?.error?.code === "22023" && source !== undefined ? "This verse is no longer translated. Reload the page." : failed };
}
