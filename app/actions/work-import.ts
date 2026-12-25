"use server";

import { revalidatePath } from "next/cache";
import { currentUser } from "@/lib/supabase/server";
import { slugify } from "@/lib/slug";
import { decodeImportPreview, isImportSource, isWorkKind, WORK_KINDS, type ImportPreview, type WorkCounts } from "@/lib/work-import";

const valid = (sources: unknown, kinds: unknown): boolean => Array.isArray(sources) && sources.length > 0 && sources.length <= 20 && sources.every(isImportSource) && Array.isArray(kinds) && kinds.length > 0 && kinds.length <= 3 && kinds.every(isWorkKind);

export async function previewWorkImport(sources: string[], kinds: string[]): Promise<{ preview?: ImportPreview; error?: string }> {
  const { supabase, user } = await currentUser();
  if (!supabase || !user || !valid(sources, kinds)) return { error: "The preview could not be loaded." };
  const { data, error } = await supabase.rpc("preview_work_import", { p_sources: sources, p_kinds: kinds });
  const preview = error ? null : decodeImportPreview(data);
  return preview ? { preview } : { error: "The preview could not be loaded." };
}
export async function createProjectFromMyWork(title: string, sources: string[], kinds: string[], choices: Record<string, string>, expected: WorkCounts): Promise<{ slug?: string; error?: string; changed?: boolean }> {
  const { supabase, user } = await currentUser(), failed = { error: "The project was not created. Try again." };
  const name = typeof title === "string" ? title.trim() : "";
  if (!supabase || !user || !valid(sources, kinds) || !choices || typeof choices !== "object" || !Object.values(choices).every(isImportSource)) return failed;
  if (!name || name.length > 200) return { error: "Enter a project name." };
  const p_expected = Object.fromEntries(WORK_KINDS.map(kind => [kind, Number(expected?.[kind])]));
  const base = slugify(name);
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const slug = attempt ? `${base}-${attempt + 1}` : base;
    const { data, error } = await supabase.rpc("create_project_from_my_work", { p_slug: slug, p_title: name, p_sources: sources, p_kinds: kinds, p_choices: choices, p_expected });
    if (!error && data === slug) { revalidatePath("/", "layout"); return { slug }; }
    if (error?.code === "40001") return { changed: true, error: "Your work changed. Check the new numbers and try again." };
    if (error?.code === "54000") return { error: "That is too much for one import. Choose fewer projects." };
    if (error?.code !== "23505") break;
  }
  return failed;
}
export async function deleteSavedWork(source: string): Promise<{ ok?: true; error?: string }> {
  const { supabase, user } = await currentUser(), project = /^saved:([1-9]\d{0,17})$/.exec(source)?.[1];
  if (!supabase || !user || !project) return { error: "The saved copy was not deleted." };
  const { data, error } = await supabase.rpc("delete_saved_work", { p_project: project });
  if (error || data !== true) return { error: "The saved copy was not deleted." };
  revalidatePath("/projects/import");
  return { ok: true };
}
