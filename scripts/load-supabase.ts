import { readFileSync } from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { PARASHOT } from "../data/parashot";
import { aliasRecords } from "../lib/references";
import type { BookFile, Manifest } from "./text-types";

const BATCH = 200;

function asId(data: unknown, label: string): number {
  if (typeof data !== "object" || data === null || !("id" in data)) {
    throw new Error(`${label} did not return an id`);
  }
  const id = Number((data as { id: unknown }).id);
  if (!Number.isSafeInteger(id)) throw new Error(`${label} returned an invalid id`);
  return id;
}

async function expectOk(label: string, error: { message: string } | null) {
  if (error) throw new Error(`${label}: ${error.message}`);
}

async function upsertId(
  supabase: SupabaseClient,
  table: string,
  row: Record<string, unknown>,
  onConflict: string,
): Promise<number> {
  const { data, error } = await supabase
    .from(table)
    .upsert(row, { onConflict })
    .select("id")
    .single();
  await expectOk(table, error);
  return asId(data, table);
}

export async function loadManifest(
  url: string,
  serviceRoleKey: string,
  manifest: Manifest,
  textsDir: string,
) {
  const supabase = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  for (const work of manifest.works) {
    const workId = await upsertId(
      supabase,
      "works",
      {
        slug: work.slug,
        title: work.title,
        language_code: work.languageCode,
        direction: work.direction,
        license: work.license,
        source_url: work.sourceUrl,
        attribution: work.attribution,
        sort_order: work.slug === "tanakh" ? 1 : work.slug === "nt" ? 2 : work.slug === "book-of-mormon" ? 3 : 4,
      },
      "slug",
    );
    const translationId = await upsertId(
      supabase,
      "translations",
      {
        slug: work.baseTranslation.slug,
        title: work.baseTranslation.title,
        language_code: work.baseTranslation.languageCode,
        license: work.baseTranslation.license,
        source_url: work.baseTranslation.sourceUrl,
        attribution: work.baseTranslation.attribution,
      },
      "slug",
    );
    const link = await supabase.from("work_base_translations").upsert(
      { work_id: workId, translation_id: translationId },
      { onConflict: "work_id" },
    );
    await expectOk("work_base_translations", link.error);

    for (const entry of work.books) {
      const book = JSON.parse(readFileSync(path.join(textsDir, entry.file), "utf8")) as BookFile;
      await loadBook(supabase, workId, translationId, book);
      console.log(`Loaded ${book.title} into Supabase`);
    }
  }

  await loadAliases(supabase);
  await loadParashot(supabase);
}

async function loadBook(
  supabase: SupabaseClient,
  workId: number,
  translationId: number,
  book: BookFile,
) {
  const bookId = await upsertId(
    supabase,
    "books",
    {
      work_id: workId,
      slug: book.slug,
      title: book.title,
      abbreviation: book.abbreviation,
      osis_code: book.osis,
      sort_order: book.sortOrder,
    },
    "work_id,osis_code",
  );

  const chapterNumbers = [...new Set(book.verses.map((verse) => verse.chapter))].sort(
    (a, b) => a - b,
  );
  const chapterRows = chapterNumbers.map((number) => ({ book_id: bookId, number }));
  const chapters = await supabase
    .from("chapters")
    .upsert(chapterRows, { onConflict: "book_id,number" })
    .select("id, number");
  await expectOk("chapters", chapters.error);
  const chapterId = new Map<number, number>();
  for (const row of chapters.data ?? []) {
    chapterId.set(Number(row.number), asId(row, "chapters"));
  }

  const verseRows = book.verses.map((verse) => ({
    chapter_id: chapterId.get(verse.chapter),
    number: verse.number,
    suffix: "",
    osis_id: verse.osisId,
    original_text: verse.original,
    omitted_in_base: verse.omittedInBase,
  }));
  for (const row of verseRows) {
    if (row.chapter_id == null) throw new Error(`Missing chapter for ${row.osis_id}`);
  }

  const verseIds = new Map<string, number>();
  for (let i = 0; i < verseRows.length; i += BATCH) {
    const batch = verseRows.slice(i, i + BATCH);
    const saved = await supabase
      .from("verses")
      .upsert(batch, { onConflict: "osis_id" })
      .select("id, osis_id");
    await expectOk("verses", saved.error);
    if ((saved.data ?? []).length !== batch.length) {
      throw new Error(`verses upsert returned ${saved.data?.length ?? 0} of ${batch.length} rows`);
    }
    for (const row of saved.data ?? []) {
      if (typeof row.osis_id !== "string") continue;
      verseIds.set(row.osis_id, asId(row, "verses"));
    }
    console.log(`  ${book.osis} verses ${Math.min(i + BATCH, verseRows.length)}/${verseRows.length}`);
  }

  const translationRows = book.verses
    .filter((verse) => verse.translation.trim().length > 0)
    .map((verse) => ({
      verse_id: verseIds.get(verse.osisId),
      translation_id: translationId,
      body: verse.translation,
    }));
  for (const row of translationRows) {
    if (row.verse_id == null) {
      throw new Error("Missing verse id while loading translations");
    }
  }
  for (let i = 0; i < translationRows.length; i += BATCH) {
    const saved = await supabase
      .from("verse_translations")
      .upsert(translationRows.slice(i, i + BATCH), { onConflict: "verse_id,translation_id" });
    await expectOk("verse_translations", saved.error);
  }
}

async function loadAliases(supabase: SupabaseClient) {
  const { data, error } = await supabase.from("books").select("id, osis_code");
  await expectOk("books", error);
  const bookId = new Map<string, number>();
  for (const row of data ?? []) {
    if (typeof row.osis_code === "string") bookId.set(row.osis_code, asId(row, "books"));
  }
  // The parser also knows books whose text is not published here yet, such as Doctrine and Covenants.
  const published = new Set((JSON.parse(readFileSync("data/texts/catalog.json", "utf8")) as { books: { osis: string }[] }).books.map((book) => book.osis));
  const rows = aliasRecords().filter((row) => bookId.has(row.osis) || published.has(row.osis)).map((row) => ({
    book_id: bookId.get(row.osis),
    alias: row.alias,
    normalized: row.normalized,
  }));
  for (const row of rows) {
    if (row.book_id == null) throw new Error(`No book id for alias ${row.alias}`);
  }
  for (let i = 0; i < rows.length; i += BATCH) {
    const saved = await supabase.from("book_aliases").upsert(rows.slice(i, i + BATCH), {
      onConflict: "normalized",
    });
    await expectOk("book_aliases", saved.error);
  }
  console.log(`Loaded ${rows.length} book aliases`);
}

async function loadParashot(supabase: SupabaseClient) {
  const { data: work, error } = await supabase.from("works").select("id").eq("slug", "tanakh").single();
  await expectOk("works", error);
  const workId = asId(work, "works");
  for (const [index, portion] of PARASHOT.entries()) {
    const existing = await supabase
      .from("sections")
      .select("id")
      .eq("work_id", workId)
      .eq("kind", "parashah")
      .eq("slug", portion.slug)
      .maybeSingle();
    await expectOk("sections", existing.error);
    const row = {
      work_id: workId,
      parent_id: null,
      kind: "parashah",
      slug: portion.slug,
      title: portion.title,
      sort_order: index + 1,
      range_start: portion.start,
      range_end: portion.end,
    };
    if (existing.data) {
      const saved = await supabase.from("sections").update(row).eq("id", asId(existing.data, "sections"));
      await expectOk("sections", saved.error);
    } else {
      const saved = await supabase.from("sections").insert(row);
      await expectOk("sections", saved.error);
    }
  }
  console.log(`Loaded ${PARASHOT.length} parashot`);
}
