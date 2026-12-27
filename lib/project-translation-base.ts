import type { SupabaseClient } from "@supabase/supabase-js";
import { scriptureCollection, type ScriptureWork } from "@/data/scripture-collections";

export const PROJECT_TRANSLATION_BASES = [
  { key: "standard", label: "Standard editions (JPS 1917 / World English Bible)" },
  { key: "asv-1901", label: "American Standard Version (1901)" },
] as const;
export const DXT_PROJECT_TRANSLATION_BASE = {key:"dxt-2026",label:"DrashX Translation (DXT 2026)"} as const;
export type ProjectTranslationBase = (typeof PROJECT_TRANSLATION_BASES)[number]["key"] | typeof DXT_PROJECT_TRANSLATION_BASE.key;
export function parseProjectTranslationBase(input: unknown): ProjectTranslationBase | undefined {
  return input === "standard" || input === "asv-1901" || input === "dxt-2026" ? input : undefined;
}
export function projectTranslationBaseLabel(base: ProjectTranslationBase) {
  return base === "dxt-2026" ? DXT_PROJECT_TRANSLATION_BASE.label : PROJECT_TRANSLATION_BASES.find(edition => edition.key === base)!.label;
}

export type ProjectTranslationSettings = { edition: ProjectTranslationBase; locked: boolean };
export async function readProjectTranslationSettings(db: SupabaseClient, project: number): Promise<ProjectTranslationSettings | null> {
  const { data, error } = await db.from("project_translation_settings").select("edition,locked_at")
    .eq("project_id", project).maybeSingle();
  // A genuinely older schema can still use its historical standard base.
  // A transient read failure on a modern project must not quietly display
  // standard text in a project that may already be locked to DXT (or ASV).
  if(error){
    if(["42P01","42703","PGRST204","PGRST205"].includes(error.code??""))return null;
    throw new Error("The project base translation could not be read. Reload to retry.");
  }
  const edition = data ? parseProjectTranslationBase(data.edition) : "standard";
  if(!edition)throw new Error("The project base translation is not supported.");
  return { edition, locked: Boolean(data?.locked_at) };
}

export async function projectDxtBaseAvailable(db:SupabaseClient,project:number):Promise<boolean>{
  const {data,error}=await db.rpc("project_dxt_base_available",{p_project:project});
  return !error&&data===true;
}
export function workingTranslation(base: ProjectTranslationBase, standard: string, alternate?: string, edited?: string) {
  if(edited!==undefined)return edited;
  if(base==="dxt-2026"){
    if(!alternate?.trim())throw new Error("The selected DXT base is unavailable for this verse. Reload or contact support; your work is unchanged.");
    return alternate;
  }
  return base === "asv-1901" && alternate?.trim() ? alternate : standard;
}

/** Local application preferences cannot change these shared edition identities. */
export function standardTranslationSlug(work: ScriptureWork | "tanakh" | "nt"): string {
  if (work === "tanakh") return "jps-1917";
  if (work === "nt") return "web";
  return scriptureCollection(work)?.translationSlug ?? "web";
}
