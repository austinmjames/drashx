"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { bookPageAccess } from "./access";
import { pageKinds, parseBookPage } from "@/lib/project-pages";

export async function changeBookPages(slug: string, form: FormData) {
  const path = `/projects/${encodeURIComponent(slug)}/book-pages`;
  const { supabase, user, project, canEdit } = await bookPageAccess(slug);
  if (!canEdit) redirect(path + "?error=access");
  const field = (key: string) => String(form.get(key) ?? "");
  const id = Number(field("id"));
  const action = field("action");
  const pages = () => supabase.from("project_pages");
  let failed = false;
  if (action === "up" || action === "down" || action === "drag") {
    const { error } = await supabase.rpc("move_project_page", {
      p_project: project.id, p_page: id, p_step: action === "up" ? -1 : 1,
      ...(action === "drag" ? { p_target: Number(field("target")) } : {}),
    });
    failed = Boolean(error);
  } else if (action === "delete") {
    const { error, data } = await pages().delete().eq("id", id).eq("project_id", project.id).select("id");
    failed = Boolean(error || !data?.length);
  } else if (action === "footnotes") {
    const { data: page } = await pages().select("id").eq("project_id", project.id).eq("id", id).maybeSingle();
    if (!page) redirect(path + "?error=save");
    const source = field("notes");
    if (source.length > 25000) redirect(path + "?error=notes");
    const notes = source.split(/\r?\n/).filter((line) => line.trim()).map((line) => {
      const match = line.match(/^([1-9]\d{0,5}):\s*(\S.*)$/);
      return match && { sort_order: Number(match[1]), body: match[2].trim() };
    });
    if (notes.some((note) => !note) ||
        new Set(notes.map((note) => note?.sort_order)).size !== notes.length) redirect(path + "?error=notes");
    const { error } = await supabase.rpc("replace_project_page_footnotes", { p_page: id, p_notes: notes });
    failed = Boolean(error);
  } else if (action === "save") {
    const section = field("section"), kind = field("kind"), title = field("title").trim(), body = field("body");
    if (!["front", "back"].includes(section) || !Object.hasOwn(pageKinds, kind) ||
        !title || title.length > 160 || body.length > 50000) redirect(path + "?error=invalid");
    const values = {
      section, kind, title, content: parseBookPage(body), include_in_export: form.has("include"),
      start_on_recto: form.has("recto"), updated_by: user.id,
    };
    const old = id ? await pages().select("section").eq("project_id", project.id).eq("id", id).maybeSingle() : null;
    if (id && !old?.data) redirect(path + "?error=save");
    const tail = !old?.data || old.data.section !== section
      ? await pages().select("position").eq("project_id", project.id).eq("section", section)
        .order("position", { ascending: false }).limit(1).maybeSingle()
      : null;
    if (tail?.error) redirect(path + "?error=save");
    const positioned = tail ? { ...values, position: (tail.data?.position ?? -1) + 1 } : values;
    const result = id
      ? await pages().update(positioned).eq("project_id", project.id).eq("id", id).select("id")
      : await pages().insert({ ...positioned, project_id: project.id }).select("id");
    failed = Boolean(result.error || !result.data?.length);
  } else redirect(path + "?error=invalid");

  revalidatePath(path);
  redirect(path + (failed ? "?error=save" : "?saved=1"));
}
