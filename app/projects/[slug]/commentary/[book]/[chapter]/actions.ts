"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { commentaryDocument } from "@/lib/commentary-document";
import { loadChapter } from "@/lib/scripture";
import {translationDraftAvailable} from "@/lib/translation-draft-feature";
import { commentaryContext, commentaryHref, type CommentaryRoute } from "./context";

export async function writeCommentary(params: CommentaryRoute, form: FormData) {
  const { supabase: db, user, project, book, chapter, catalog, number, canEdit } = await commentaryContext(params);
  const path = commentaryHref(params);
  const fail = (message: string): never => redirect(`${path}?error=${encodeURIComponent(message)}`);
  if (!canEdit) fail("Only project owners and editors can make changes.");
  const field = (name: string) => String(form.get(name) ?? "").trim();
  const kind = field("kind");
  const body = field("body");
  const title = field("title");
  const remove = field("operation") === "delete";
  const id = Number(field("id"));
  if ((!remove && !body) || body.length > 20000 || title.length > 200) fail("Enter a body of up to 20,000 characters and a title of up to 200.");
  if (!Number.isSafeInteger(id) || id < 0) fail("Invalid entry.");
  const body_doc = commentaryDocument(body);
  const project_id = project.id;
  let result: { error: unknown };

  if (["project", "book", "chapter", "parashah"].includes(kind)) {
    let table = "project_introductions";
    let key: Record<string, number> = { project_id };
    if (kind === "book") {
      if (number !== 1) fail("Book introductions are edited in chapter one.");
      table = "book_introductions";
      key = { project_id, book_id: book.id };
    } else if (kind === "chapter") {
      table = "chapter_introductions";
      key = { project_id, chapter_id: chapter.id };
    } else if (kind === "parashah") {
      const name = field("section");
      const loaded = await loadChapter(catalog.osis, number);
      if (!name || !loaded?.verses.some((verse) => verse.parashah === name)) fail("Invalid parashah.");
      const { data: section } = await db.from("sections").select("id").eq("kind", "parashah")
        .eq("work_id", book.work_id).eq("title", name).maybeSingle();
      if (!section) return fail("This parashah could not be found.");
      table = "parashah_introductions";
      key = { project_id, section_id: section.id };
    }
    result = remove
      ? await db.from(table).delete().match(key)
      : await db.from(table).upsert({ ...key, body, body_doc, ...(kind === "book" ? { title } : {}) });
  } else {
    const { data: verse } = await db.from("verses").select("id,number").eq("chapter_id", chapter.id)
      .eq("osis_id", field("osis")).maybeSingle();
    if (!verse) return fail("This verse could not be found.");
    const key = { project_id, verse_id: verse.id };
    if (kind === "translation-footnote" || kind === "commentary-footnote") {
      if(kind==="translation-footnote"&&await translationDraftAvailable(db))return fail("Open the translation editor to change its footnotes safely.");
      const sort_order = Number(field("order"));
      if (!Number.isSafeInteger(sort_order) || sort_order < 1 || sort_order > 9999) fail("Enter a footnote number from 1 to 9999.");
      let table = "project_verse_translation_footnotes";
      let footnoteKey: Record<string, number> = { ...key, sort_order };
      if (kind === "commentary-footnote") {
        const { data: comment } = await db.from("commentaries").select("id").match(key).eq("id", id).maybeSingle();
        if (!comment) return fail("The commentary could not be found.");
        table = "commentary_footnotes";
        footnoteKey = { commentary_id: comment.id, sort_order };
      }
      result = remove
        ? await db.from(table).delete().match(footnoteKey)
        : await db.from(table).upsert({ ...footnoteKey, body }, { onConflict: Object.keys(footnoteKey).join(",") });
    } else if (kind === "commentary") {
      const style = field("style");
      if (!["lemma", "note", "callout"].includes(style) || (style === "callout" && !title && !remove)) fail("Choose a valid commentary style. Callouts need titles.");
      let end_verse_id: number | null = null;
      if (!remove && field("end")) {
        const end = Number(field("end"));
        if (!Number.isSafeInteger(end) || end <= verse.number) fail("The passage must end at a later verse in this chapter.");
        const { data: last } = await db.from("verses").select("id").eq("chapter_id", chapter.id)
          .eq("number", end).eq("suffix", "").maybeSingle();
        if (!last) return fail("The passage end verse could not be found.");
        end_verse_id = last.id;
      }
      const values = { kind: style, title: title || null, body, body_doc, end_verse_id };
      if (remove) result = await db.from("commentaries").delete().match(key).eq("id", id);
      else if (id) result = await db.from("commentaries").update(values).match(key).eq("id", id);
      else {
        const { data: latest } = await db.from("commentaries").select("sort_order").match(key)
          .order("sort_order", { ascending: false }).limit(1).maybeSingle();
        result = await db.from("commentaries").insert({ ...key, ...values, sort_order: (latest?.sort_order ?? -1) + 1, author_id: user.id });
      }
    } else return fail("Invalid entry type.");
  }
  if (result.error) fail("The change could not be saved.");
  revalidatePath(path);
  redirect(`${path}${field("osis") ? `#${encodeURIComponent(field("osis"))}` : ""}`);
}
