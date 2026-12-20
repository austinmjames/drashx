import { bundledEdition } from "@/lib/bundled-translation-editions";
import { findCatalogBook, publicReferenceVerse } from "@/lib/scripture";
import { readProjectTranslationSettings, standardTranslationSlug, workingTranslation, type ProjectTranslationBase } from "./project-translation-base";
import { readProjectVerseNumbering } from "./project-verse-numbering";
import { exportSourceChapter, type VerseNumbering } from "./verse-numbering";
import { groupEnglishExport } from "./project-export-numbering";
import { projectAccessFor } from "./project-access";
import { loadProjectMembership } from "./project-membership";
import { parshahNames } from "./introduction-scope";
import { projectBookTaxonomy } from "@/app/projects/new/project-book-taxonomy";
import { currentUser } from "@/lib/supabase/server";
import { hasPrintableChapter, type ExportBook, type ExportOptions } from "./project-export-options";

type DB = NonNullable<Awaited<ReturnType<typeof currentUser>>["supabase"]>;
type Result = { data: unknown; error: { code?: string } | null };
type Footnote = { sort_order: number; body: string };
export type PrintNote = { id: number; kind: string; title: string | null; lemma: string | null; body: string; body_doc?: unknown; commentary_footnotes: Footnote[] };
export type PrintVerse = { label: string; reference?: string; original: string; translation: string; notes: PrintNote[]; footnotes: Footnote[] };
export type PrintIntro = { title?: string; hide_title?: boolean; body: string; body_doc?: unknown };
export type PrintArticleGroup = { title: string; articles: PrintIntro[] };
export type PrintChapter = { book: ExportBook; number: number; verses: PrintVerse[]; bookIntro?: PrintIntro; bookIntros?: PrintIntro[]; chapterIntro?: PrintIntro; chapterIntros?: PrintIntro[]; parshahArticleGroups?: PrintArticleGroup[] };
export type PrintMatter = { id: number; section: "front" | "back"; kind: string; position: number; title: string; content: unknown; start_on_recto: boolean; project_page_footnotes: Footnote[] };
export type ExportData = { title: string; chapters: PrintChapter[]; matter: PrintMatter[]; projectIntro?: PrintIntro; projectIntros?: PrintIntro[]; notices: string[] };

function data<T>(result: Result): T {
  if (result.error) throw new Error("Project data could not be read. Try again.");
  return result.data as T;
}

function optional<T>(result: Result, fallback: T): T {
  if (result.error && ["42P01", "42703", "PGRST200", "PGRST204", "PGRST205"].includes(result.error.code ?? "")) return fallback;
  return data<T>(result);
}

type BookJoin = {
  id: number; title: string; slug: string; osis_code: string; sort_order: number; work_id: number;
  works: { title: string; language_code: string; sort_order: number };
  chapters: { number: number }[];
};

export async function loadExportProject(slug: string) {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return { kind: "auth" } as const;
  // Project RLS rejects nonmembers; check the concrete role again before allowing a settings write.
  let projectResult: Result = await supabase.from("projects").select("id,title,export_settings").eq("slug", slug).maybeSingle();
  const hasSettings = !["42703","PGRST204"].includes(projectResult.error?.code ?? "");
  if (!hasSettings) projectResult = await supabase.from("projects").select("id,title").eq("slug", slug).maybeSingle();
  const project = data<{ id: number; title: string; export_settings?: unknown } | null>(projectResult);
  if (!project) return { kind: "missing" } as const;
  const { membership: member } = await loadProjectMembership(supabase, project.id, user.id);
  if (!member) return { kind: "missing" } as const;
  const [catalog, legacy] = await Promise.all([
    supabase.from("books").select("id,title,slug,osis_code,sort_order,work_id,works!inner(title,language_code,sort_order),chapters!inner(number)"),
    supabase.from("project_books").select("book_id").eq("project_id", project.id),
  ]);
  const available = data<BookJoin[]>(catalog);
  const books = available.map(b => ({
    id: b.id, slug: b.slug, osis: b.osis_code, title: b.title, sort: b.works.sort_order * 1000 + b.sort_order, work: b.work_id,
    language: b.works.language_code,
    chapterCount: (b.chapters ?? []).reduce((max, chapter) => Math.max(max, chapter.number), 0),
  })).filter(book => book.chapterCount > 0).sort((a,b) => a.sort - b.sort || a.id - b.id);
  const ids = new Set(books.map(b => b.id));
  const taxonomy = projectBookTaxonomy(available.filter(b => ids.has(b.id)).map(b => ({
    id: b.id, title: b.title, slug: b.slug, osisCode: b.osis_code, sortOrder: b.sort_order, workId: b.work_id, workTitle: b.works.title,
  })));
  const legacyIds = data<{ book_id: number }[]>(legacy).map(row => row.book_id).filter(id => ids.has(id));
  const numbering = (await readProjectVerseNumbering(supabase, project.id)).value;
  return { kind: "ok", supabase, project, books, taxonomy, legacyIds, numbering, canEdit: hasSettings && projectAccessFor(member).canEditProject } as const;
}

type NoteRow = PrintNote & { verse_id: number; sort_order: number };
type VerseRow = {
  id: number; osis_id?: string; number: number; suffix: string; original_text: string;
  verse_translations: { translation_id: number; body: string }[];
};
type EditedRow = { verse_id: number; body: string; is_edited: boolean };
type VerseFootnote = Footnote & { verse_id: number };

async function getChapter(db: DB, project: number, chapter: { id: number; number: number; book: ExportBook }, baseId: number | undefined, options: ExportOptions, edition: ProjectTranslationBase, projectStandard: boolean): Promise<PrintChapter> {
  const verses = data<VerseRow[]>(
    await db.from("verses").select("id,osis_id,number,suffix,original_text,verse_translations(translation_id,body)")
      .eq("chapter_id", chapter.id).order("number").order("suffix"),
  );
  const canonicalBook = projectStandard && chapter.book.osis ? findCatalogBook(chapter.book.osis) : null;
  const bundle = canonicalBook && edition === "asv-1901" ? bundledEdition(canonicalBook)?.bodies : undefined;
  const ids = verses.map(v => v.id);
  if (!ids.length) return { book: chapter.book, number: chapter.number, verses: [] };
  const [noteResult, editResult, footnoteResult] = await Promise.all([
    options.commentary || options.annotatedOnly ? db.from("commentaries").select("*,commentary_footnotes(sort_order,body)")
      .eq("project_id", project).in("verse_id", ids).order("sort_order").order("id") : Promise.resolve({data: [], error: null}),
    options.translation ? db.from("project_verse_translations").select("verse_id,body,is_edited")
      .eq("project_id", project).in("verse_id", ids).eq("is_edited", true) : Promise.resolve({data: [], error: null}),
    options.translation ? db.from("project_verse_translation_footnotes").select("verse_id,sort_order,body")
      .eq("project_id", project).in("verse_id", ids).order("sort_order") : Promise.resolve({data: [], error: null}),
  ]);
  const notes = data<NoteRow[]>(noteResult);
  const edited = new Map(optional<EditedRow[]>(editResult, []).filter(row => row.is_edited).map(r => [r.verse_id, r.body]));
  const footnotes = optional<VerseFootnote[]>(footnoteResult, []);
  const notesByVerse = new Map<number, PrintNote[]>();
  const footnotesByVerse = new Map<number, Footnote[]>();
  for (const note of notes) {
    if (!options.sidenotes && note.kind === "sidenote") continue;
    notesByVerse.set(note.verse_id, [...(notesByVerse.get(note.verse_id) ?? []), note]);
  }
  for (const note of footnotes) footnotesByVerse.set(note.verse_id, [...(footnotesByVerse.get(note.verse_id) ?? []), note]);
  return {
    book: chapter.book, number: chapter.number,
    verses: verses.filter(v => !options.annotatedOnly || notesByVerse.has(v.id)).map(v => ({
      label: `${v.number}${v.suffix}`, original: v.original_text,
      translation: workingTranslation(edition, v.verse_translations?.find(t => t.translation_id === baseId)?.body ||
        (canonicalBook ? publicReferenceVerse(canonicalBook, chapter.number, v.number)?.translation ?? "" : ""),
        bundle?.get(v.osis_id ?? ""), edited.get(v.id)),
      notes: notesByVerse.get(v.id) ?? [],
      footnotes: footnotesByVerse.get(v.id) ?? [],
    })),
  };
}

export async function loadExportData(db: DB, project: {id: number; title: string}, books: ExportBook[], options: ExportOptions, numbering: VerseNumbering = "hebrew"): Promise<ExportData> {
  const range = options.range === "chapters" ? {start: options.start, end: options.end} : undefined;
  const settings = options.translation ? await readProjectTranslationSettings(db,project.id) : null;
  const edition = settings?.edition ?? "standard";
  const pinned = new Map<string,number>();
  if (settings) {const r = await db.from("translations").select("id,slug").in("slug",["jps-1917","web"]);for(const row of data<{id:number;slug:string}[]>(r)) pinned.set(row.slug,row.id);}
  const selected = new Set(options.range === "project" ? options.bookIds : [options.book]);
  const picked = books.filter(b => selected.has(b.id));
  const workIds = [...new Set(picked.map(b => b.work))];
  let base = new Map<number, number>();
  const chapters: {id: number; number: number; book: ExportBook}[] = [];
  if (picked.length) {
    const results = await Promise.all([
      db.from("work_base_translations").select("work_id,translation_id").in("work_id", workIds),
      ...picked.map(async book => {
        let query = db.from("chapters").select("id,number").eq("book_id", book.id).order("number");
        if (range && numbering === "hebrew") query = query.gte("number", range.start).lte("number", range.end);
        return {book, chapterRows: data<{id: number;number: number}[]>(await query)};
      }),
    ] as const);
    base = new Map(data<{work_id: number;translation_id: number}[]>(results[0]).map(r => [r.work_id,r.translation_id]));
    for (const r of results.slice(1) as {book: ExportBook; chapterRows: {id: number;number: number}[]}[]) {
      for (const c of r.chapterRows) {
        if (range && numbering === "english" && !exportSourceChapter(r.book.osis ?? "", c.number, range.start, range.end)) continue;
        chapters.push({...c,book:r.book});
      }
    }
  }

  const getOptionalData = async () => {
    const empty = {data: [], error: null};
    const articleFields = "scope,book_id,chapter_id,section_id,title,body,body_doc,sections(title)";
    const scopedArticles = (fields: string) => db.from("chapter_intro_articles").select(fields)
      .eq("project_id",project.id).order("position").order("id");
    const readArticles = async (): Promise<Result> => {
      const withVisibility = await scopedArticles(articleFields + ",hide_title");
      return ["42703", "PGRST204"].includes(withVisibility.error?.code ?? "")
        ? await scopedArticles(articleFields) : withVisibility;
    };
    const [bookIntro, chapterIntro, projectIntro, matter, articles] = await Promise.all([
      options.commentary ? db.from("book_introductions").select("*").eq("project_id", project.id) : empty,
      options.commentary ? db.from("chapter_introductions").select("*").eq("project_id", project.id) : empty,
      options.commentary ? db.from("project_introductions").select("body,body_doc").eq("project_id", project.id) : empty,
      options.front || options.back || options.appendix ? db.from("project_pages")
        .select("id,section,kind,position,title,content,start_on_recto,project_page_footnotes(sort_order,body)")
        .eq("project_id", project.id).eq("include_in_export", true).order("position").order("id") : empty,
      options.commentary ? readArticles() : empty,
    ]);
    const scoped = !articles.error;
    type ScopedIntro = PrintIntro & {scope:string;chapter_id:number|null;book_id:number|null;section_id:number|null;sections?:{title:string}|null};
    const newer = scoped ? data<ScopedIntro[]>(articles) : [];
    if (articles.error) optional(articles, []);
    const legacyArticles = !scoped && options.commentary ? await db.from("chapter_intro_articles")
      .select("chapter_id,title,body,body_doc").eq("project_id",project.id).order("id") : null;
    const groupBy=(list:(PrintIntro&{chapter_id?:number|null;book_id?:number|null})[], field:"chapter_id"|"book_id")=>{
      const map=new Map<number,PrintIntro[]>();
      for(const entry of list){const value=entry[field];if(value!=null)map.set(value,[...(map.get(value)??[]),entry]);}
      return map;
    };
    const parshahIntros=new Map<string,PrintIntro[]>();
    for(const article of newer) if(article.scope==="parashah"&&article.sections?.title){
      const label=article.sections.title;
      parshahIntros.set(label,[...(parshahIntros.get(label)??[]),{...article,title:article.title||label+" introduction"}]);
    }
    return {
      parshahIntros,
      projectIntros:scoped?newer.filter(item=>item.scope==="project"):undefined,
      bookIntros:scoped?groupBy(newer.filter(item=>item.scope==="book"),"book_id"):undefined,
      chapterIntros:scoped?groupBy(newer.filter(item=>item.scope==="chapter"),"chapter_id"):
        legacyArticles&&!legacyArticles.error?groupBy(data<(PrintIntro&{chapter_id:number})[]>(legacyArticles),"chapter_id"):null,
      bookIntro: new Map(data<(PrintIntro & {book_id: number})[]>(bookIntro).map(i => [i.book_id, i])),
      chapterIntro: new Map(data<(PrintIntro & {chapter_id: number})[]>(chapterIntro).map(i => [i.chapter_id, i])),
      projectIntro: optional<PrintIntro[]>(projectIntro, [])[0],
      matter: optional<PrintMatter[]>(matter, []).filter(p => p.kind === "appendix" ? options.appendix : p.section === "front" ? options.front : options.back),
      ...(matter.error && ["42P01","PGRST200","PGRST205"].includes(matter.error.code ?? "") ? { notice: "Saved book pages are not available in this workspace yet. Only generated front matter is included." } : {}),
    };
  };
  const optionalData = await getOptionalData();
  const printed: PrintChapter[] = [];
  const seenBooks = new Set<number>();
  const seenPortions = new Set<string>();
  for(let i = 0; i < chapters.length; i += 12) {
    const slice = chapters.slice(i, i + 12);
    const group = await Promise.all(slice.map(c => {
      const book = settings && c.book.osis ? findCatalogBook(c.book.osis) : null;
      const baseId = book ? pinned.get(standardTranslationSlug(book.work)) : base.get(c.book.work);
      return getChapter(db, project.id, c, baseId, options, edition, settings !== null);
    }));
    const { bookIntro, chapterIntro } = optionalData;
    for(const [index, c] of group.entries()) {
      if (!seenBooks.has(c.book.id)) {
        if(optionalData.bookIntros)c.bookIntros=optionalData.bookIntros.get(c.book.id)??[];
        else c.bookIntro=bookIntro.get(c.book.id);
      }
      if (optionalData.chapterIntros) c.chapterIntros = optionalData.chapterIntros.get(slice[index].id) ?? [];
      else c.chapterIntro = chapterIntro.get(slice[index].id);
      const portions=parshahNames(c.book.osis??"",c.number).filter(label=>!seenPortions.has(label)&&optionalData.parshahIntros.has(label));
      c.parshahArticleGroups = portions.map(title => ({ title, articles: optionalData.parshahIntros.get(title) ?? [] }));
      if (!hasPrintableChapter(c, options)) continue;
      portions.forEach(label=>seenPortions.add(label));
      seenBooks.add(c.book.id);
      printed.push(c);
    }
  }
  const grouping = numbering === "english" ? groupEnglishExport(printed, range) : null;
  const notices = optionalData.notice ? [optionalData.notice] : [];
  if (grouping?.withheld) notices.push("Some verses retain Hebrew numbering because this numbering system does not provide an exact match.");
  return { title: project.title, chapters: grouping?.chapters ?? printed, matter: optionalData.matter, projectIntro: optionalData.projectIntro, projectIntros: optionalData.projectIntros, notices };
}
