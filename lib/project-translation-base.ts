import type { SupabaseClient } from "@supabase/supabase-js";
import { scriptureCollection, type ScriptureWork } from "@/data/scripture-collections";

export const PROJECT_TRANSLATION_BASES = [
  { key: "standard", label: "Standard editions (JPS 1917 / World English Bible)" },
  { key: "asv-1901", label: "American Standard Version (1901)" },
] as const;
export type ProjectTranslationBase = (typeof PROJECT_TRANSLATION_BASES)[number]["key"];
export function parseProjectTranslationBase(input: unknown): ProjectTranslationBase | undefined {
  return input === "standard" || input === "asv-1901" ? input : undefined;
}
export function projectTranslationBaseLabel(base: ProjectTranslationBase) {
  return PROJECT_TRANSLATION_BASES.find(edition => edition.key === base)!.label;
}

export type ProjectTranslationSettings = { edition: ProjectTranslationBase; locked: boolean };
export async function readProjectTranslationSettings(db: SupabaseClient, project: number): Promise<ProjectTranslationSettings | null> {
  const { data, error } = await db.from("project_translation_settings").select("edition,locked_at")
    .eq("project_id", project).maybeSingle();
  // Older schema must keep working, but never claim the new lock is active.
  if (error) return null;
  const edition = data ? parseProjectTranslationBase(data.edition) : "standard";
  return edition ? { edition, locked: Boolean(data?.locked_at) } : null;
}

export function workingTranslation(base: ProjectTranslationBase, standard: string, asv?: string, edited?: string) {
  return edited ?? (base === "asv-1901" && asv?.trim() ? asv : standard);
}

/** Local application preferences cannot change these shared edition identities. */
export function standardTranslationSlug(work: ScriptureWork | "tanakh" | "nt"): string {
  if (work === "tanakh") return "jps-1917";
  if (work === "nt") return "web";
  return scriptureCollection(work)?.translationSlug ?? "web";
}
