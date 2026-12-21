"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { normalizeBackTranslation } from "@/lib/back-translation";
import { loadProjectMembership } from "@/lib/project-membership";
import { projectAccessFor } from "@/lib/project-access";
import { currentUser } from "@/lib/supabase/server";

export async function saveBackTranslation(slug: string, verseId: number, formData: FormData) {
  const book = String(formData.get("book") ?? "genesis");
  const chapter = String(formData.get("chapter") ?? "1");
  const path = `/projects/${slug}/back-translation?book=${encodeURIComponent(book)}&chapter=${encodeURIComponent(chapter)}`;
  const { supabase, user } = await currentUser();
  if (!supabase || !user) redirect(`/login?next=${encodeURIComponent(path)}`);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !Number.isSafeInteger(verseId) || verseId < 1) {
    redirect(`${path}&error=verse`);
  }
  const body = normalizeBackTranslation(String(formData.get("body") ?? ""));
  if (!body) redirect(`${path}&error=body`);

  const project = await supabase.from("projects").select("id").eq("slug", slug).maybeSingle();
  if (!project.data) redirect("/projects");
  const { membership } = await loadProjectMembership(supabase, project.data.id, user.id);
  if (!projectAccessFor(membership).allows("edit_translation")) redirect(`${path}&error=forbidden`);

  const saved = await supabase.from("project_back_translations").upsert({
    project_id: project.data.id,
    verse_id: verseId,
    body,
    updated_by: user.id,
  }).select("verse_id").maybeSingle();
  if (saved.error || !saved.data) redirect(`${path}&error=save`);
  revalidatePath(`/projects/${slug}/back-translation`);
  redirect(`${path}&saved=1`);
}
