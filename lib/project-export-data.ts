import {readNamedProjectTranslations} from "@/lib/named-project-translations-server";
import {namedTranslationPublicationCredit} from "@/lib/named-project-translations";
import {researchPrintLayout} from "./project-research-print";
import {loadResearchPrintAppendices,type ResearchPrintAppendix} from "./project-research-export-server";
import { EXPANSION_COLLECTIONS } from "@/data/scripture-collections";
import {appendDxtPrintFootnotes,readProjectDxtBaseChapter} from "./project-dxt-base";
import { bundledEdition } from "@/lib/bundled-translation-editions";
import { findCatalogBook, publicReferenceVerse } from "@/lib/scripture";
import { readProjectTranslationSettings, standardTranslationSlug, workingTranslation, type ProjectTranslationBase } from "./project-translation-base";
import { readProjectVerseNumbering } from "./project-verse-numbering";
import { exportSourceChapter, type VerseNumbering } from "./verse-numbering";
import { groupEnglishExport, trimExportVerses } from "./project-export-numbering";
import { projectAccessFor } from "./project-access";
import { loadProjectMembership } from "./project-membership";
import { parshahNames } from "./introduction-scope";
import { projectBookTaxonomy } from "@/app/projects/new/project-book-taxonomy";
import { currentUser } from "@/lib/supabase/server";
import { collectArticleTargets, type ExportArticle } from "./export-article-selection";
import { annotatedPassageIds } from "./annotated-export-passages";
import { hasPrintableChapter, inlineAnnotatedScripture, type ExportBook, type ExportOptions } from "./project-export-options";

type DB = NonNullable<Awaited<ReturnType<typeof currentUser>>["supabase"]>;
type Result = { data: unknown; error: { code?: string } | null };
type Footnote = { sort_order: number; body: string };
export type PrintNote = { id: number; end_verse_id?: number | null; kind: string; title: string | null; lemma: string | null; body: string; body_doc?: unknown; commentary_footnotes: Footnote[] };
export type PrintVerse = { sourceId?: number; passageGroup?: number; label: string; reference?: string; original: string; translation: string; notes: PrintNote[]; footnotes: Footnote[] };
export type PrintIntro = { key?: string; title?: string; hide_title?: boolean; /** After its project, book, chapter or portion instead of before it (#220). */ at_end?: boolean | null; body: string; body_doc?: unknown };
export type PrintArticleGroup = { title: string; articles: PrintIntro[] };
/** Articles that follow a chapter: its own, then those of a portion or book that ends with it. */
export type PrintEndArticles = PrintArticleGroup & { scope: "chapter" | "parashah" | "book" };
export type PrintChapter = { book: ExportBook; number: number; verses: PrintVerse[]; bookIntro?: PrintIntro; bookIntros?: PrintIntro[]; chapterIntro?: PrintIntro; chapterIntros?: PrintIntro[]; parshahArticleGroups?: PrintArticleGroup[]; endArticles?: PrintEndArticles[] };
export type PrintMatter = { id: number; section: "front" | "back"; kind: string; position: number; title: string; content: unknown; start_on_recto: boolean; project_page_footnotes: Footnote[] };
export type ExportData = { baseTranslation?:ProjectTranslationBase; namedTranslationCredits?:string[]; researchAppendices?:ResearchPrintAppendix[]; title: string; chapters: PrintChapter[]; matter: PrintMatter[]; projectIntro?: PrintIntro; projectIntros?: PrintIntro[]; notices: string[]; /** Every article of the project, printed or not. */ articleIds?: number[] };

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
  })).filter(book => book.chapterCount > 0 && findCatalogBook(book.slug)?.work !== "quran").sort((a,b) => a.sort - b.sort || a.id - b.id);
  const ids = new Set(books.map(b => b.id));
  const taxonomy = projectBookTaxonomy(available.filter(b => ids.has(b.id)).map(b => ({
    id: b.id, title: b.title, slug: b.slug, osisCode: b.osis_code, sortOrder: b.sort_order, workId: b.work_id, workTitle: b.works.title,
  })));
  const legacyIds = data<{ book_id: number }[]>(legacy).map(row => row.book_id).filter(id => ids.has(id));
  const numbering = (await readProjectVerseNumbering(supabase, project.id)).value;
  return { kind: "ok", supabase, project, books, taxonomy, legacyIds, numbering, canEdit: hasSettings && projectAccessFor(member).canEditProject,isOwner:projectAccessFor(member).isOwner,isAdmin:projectAccessFor(member).isAdmin } as const;
}

type NoteRow = PrintNote & { verse_id: number; sort_order: number };
type VerseRow = {
  id: number; osis_id?: string; number: number; suffix: string; original_text: string;
  verse_translations: { translation_id: number; body: string }[];
};
type EditedRow = { verse_id: number; body: string; is_edited: boolean };
type VerseFootnote = Footnote & { verse_id: number };

async function getChapter(db: DB, project: number, chapter: { id: number; number: number; book: ExportBook }, baseId: number | undefined, options: ExportOptions, edition: ProjectTranslationBase, projectStandard: boolean, texts?: ReadonlyMap<number, string>): Promise<PrintChapter> {
  const verses = data<VerseRow[]>(
    await db.from("verses").select("id,osis_id,number,suffix,original_text,verse_translations(translation_id,body)")
      .eq("chapter_id", chapter.id).order("number").order("suffix"),
  );
  const canonicalBook = projectStandard && chapter.book.osis ? findCatalogBook(chapter.book.osis) : null;
  const bundle = canonicalBook && edition === "asv-1901" ? bundledEdition(canonicalBook)?.bodies : undefined;
  const ids = verses.map(v => v.id);
  if (!ids.length) return { book: chapter.book, number: chapter.number, verses: [] };
  const dxt=options.translation&&!texts&&edition==="dxt-2026"?await readProjectDxtBaseChapter(db,project,chapter.id,verses.map(v=>({id:v.id,osis_id:v.osis_id??""}))):null;
  if(options.translation&&!texts&&edition==="dxt-2026"&&!dxt)throw new Error("The selected DXT base could not be read for the export. No standard text was substituted.");
  const dxtByVerse=new Map(dxt?.verses.map(v=>[v.verseId,v])??[]);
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
  const passageGroups = inlineAnnotatedScripture(options) ? annotatedPassageIds(ids,notes.filter(note => options.sidenotes || note.kind !== "sidenote")) : new Map<number,number>();
  for (const note of footnotes) footnotesByVerse.set(note.verse_id, [...(footnotesByVerse.get(note.verse_id) ?? []), note]);
  return {
    book: chapter.book, number: chapter.number,
    verses: verses.filter(v => !options.annotatedOnly || notesByVerse.has(v.id) || passageGroups.has(v.id)).map(v => {
      const sourceDxt=dxtByVerse.get(v.id);
      const translation=texts ? texts.get(v.id) ?? "" : !options.translation&&edition==="dxt-2026" ? "" : workingTranslation(edition,
        v.verse_translations?.find(t => t.translation_id === baseId)?.body ||
        (canonicalBook ? publicReferenceVerse(canonicalBook, chapter.number, v.number)?.translation ?? "" : ""),
        edition==="dxt-2026"?sourceDxt?.body:bundle?.get(v.osis_id ?? ""), edited.get(v.id));
      const ownFootnotes=texts?[]:footnotesByVerse.get(v.id)??[];
      const print=sourceDxt?appendDxtPrintFootnotes(translation,ownFootnotes,sourceDxt):{body:translation,notes:ownFootnotes};
      return {...(passageGroups.has(v.id)?{sourceId:v.id,passageGroup:passageGroups.get(v.id)}:{}),label:`${v.number}${v.suffix}`,original:v.original_text,translation:print.body,
              notes:notesByVerse.get(v.id)??[],footnotes:print.notes};
    }),
  };
}

export async function loadExportData(db: DB, project: {id: number; title: string}, books: ExportBook[], options: ExportOptions, numbering: VerseNumbering = "hebrew", /** Wording in another language, by verse, in place of the English. */ texts?: ReadonlyMap<number, string>): Promise<ExportData> {
  if (books.some(book => Boolean(book.osis && findCatalogBook(book.osis)?.work === "quran"))) throw new Error("Quran export is not enabled for the current reference editions.");
  const range = options.range === "chapters" ? {start: options.start, end: options.end} : undefined;
  const settings = options.translation ? await readProjectTranslationSettings(db,project.id) : null;
  const edition = settings?.edition ?? "standard";
  const pinned = new Map<string,number>();
  if (settings) {const r = await db.from("translations").select("id,slug").in("slug",["jps-1917","web",...EXPANSION_COLLECTIONS.map(collection => collection.translationSlug)]);for(const row of data<{id:number;slug:string}[]>(r)) pinned.set(row.slug,row.id);}
  const selected = new Set(options.range === "project" ? options.bookIds : [options.book]);
  const picked = books.filter(b => selected.has(b.id));
  const workIds = [...new Set(picked.map(b => b.work))];
  let base = new Map<number, number>();
  const sources: {id: number; number: number; book: ExportBook}[] = [];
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
        sources.push({...c,book:r.book});
      }
    }
  }

  const [articleSource, matter] = await Promise.all([
    loadExportArticles(db, project.id),
    options.front || options.back ? db.from("project_pages")
      .select("id,section,kind,position,title,content,start_on_recto,project_page_footnotes(sort_order,body)")
      .eq("project_id", project.id).eq("include_in_export", true).order("position").order("id") : {data:[],error:null},
  ]);
  const included = new Set(options.excludedArticles ?? []);
  const articles = articleSource.filter(article => !included.has(article.key));
  const printedMatter = optional<PrintMatter[]>(matter, []);
  const notice = matter.error && ["42P01","PGRST200","PGRST205"].includes(matter.error.code ?? "")
    ? "Saved book pages are not available in this workspace yet. Only generated front matter is included." : undefined;
  const bookArticles = new Map<number, PrintIntro[]>();
  const chapterArticles = new Map<number, PrintIntro[]>();
  const portionArticles = new Map<string, PrintIntro[]>();
  for (const article of articles) {
    if (article.at_end) continue;
    if (article.scope === "book" && article.book_id != null) {
      bookArticles.set(article.book_id, [...(bookArticles.get(article.book_id) ?? []), article]);
    } else if (article.scope === "chapter" && article.chapter_id != null) {
      chapterArticles.set(article.chapter_id, [...(chapterArticles.get(article.chapter_id) ?? []), article]);
    } else if (article.scope === "parashah" && article.sections?.title) {
      const label = article.sections.title;
      portionArticles.set(label, [...(portionArticles.get(label) ?? []), {...article,title:article.title || label + " introduction"}]);
    }
  }
  // Articles at the end follow the last chapter here of their book or portion.
  const lastOfBook = new Map(sources.map((c, i) => [c.book.id, i])), lastOfPortion = new Map(sources.flatMap((c, i) => parshahNames(c.book.osis ?? "", c.number).map(label => [label, i] as const)));
  const endArticles = (source: (typeof sources)[number], at: number): PrintEndArticles[] => {
    const ending = (scope: PrintEndArticles["scope"], title: string, own: (article: ScopedArticle) => boolean) => ({scope, title, articles: articles.filter(article => article.at_end && article.scope === scope && own(article))});
    return [ending("chapter", `Chapter ${source.number}`, article => article.chapter_id === source.id),
      ...parshahNames(source.book.osis ?? "", source.number).filter(label => lastOfPortion.get(label) === at).map(label => ending("parashah", label, article => article.sections?.title === label)),
      ...(lastOfBook.get(source.book.id) === at ? [ending("book", source.book.title, article => article.book_id === source.book.id)] : []),
    ].filter(group => group.articles.length);
  };
  const printed: PrintChapter[] = [];
  const seenBooks = new Set<number>();
  const seenPortions = new Set<string>();
  for(let i = 0; i < sources.length; i += 12) {
    const slice = sources.slice(i, i + 12);
    const group = await Promise.all(slice.map(c => {
      const book = settings && c.book.osis ? findCatalogBook(c.book.osis) : null;
      const baseId = book ? pinned.get(standardTranslationSlug(book.work)) : base.get(c.book.work);
      return getChapter(db, project.id, c, baseId, options, edition, settings !== null, texts);
    }));
    for(const [index, c] of group.entries()) {
      if (!seenBooks.has(c.book.id)) c.bookIntros = bookArticles.get(c.book.id) ?? [];
      c.chapterIntros = chapterArticles.get(slice[index].id) ?? [];
      const portions=parshahNames(c.book.osis??"",c.number).filter(label=>!seenPortions.has(label)&&portionArticles.has(label));
      c.parshahArticleGroups = portions.map(title => ({ title, articles: portionArticles.get(title) ?? [] }));
      c.endArticles = endArticles(slice[index], i + index);
      if (!hasPrintableChapter(c, options)) continue;
      portions.forEach(label=>seenPortions.add(label));
      seenBooks.add(c.book.id);
      printed.push(c);
    }
  }
  const grouping = numbering === "english" ? groupEnglishExport(printed, range) : null;
  const notices = notice ? [notice] : [];
  if (grouping?.withheld) notices.push("Some verses retain Hebrew numbering because this numbering system does not provide an exact match.");
  const numbered = grouping?.chapters ?? printed;
  const chapters = range && (options.startVerse !== undefined || options.endVerse !== undefined) ? trimExportVerses(numbered, options).filter(c => hasPrintableChapter(c, options)) : numbered;
  const printedWorks=new Set(printed.map(c=>c.book.work));
  const named=options.translation&&!texts?await readNamedProjectTranslations(db,project.id):{state:"off" as const};
  const namedTranslationCredits=named.state==="ready"?named.items.filter(e=>e.editionId!==null&&e.name&&e.consistent&&printedWorks.has(e.workId)).map(namedTranslationPublicationCredit):[];
  if(named.state==="unavailable")notices.push("The project translation edition name could not be read. Review publication credits before exporting.");
  const researchAppendices=options.researchArtifacts?.length?await loadResearchPrintAppendices(db,project.id,options.researchArtifacts,researchPrintLayout(options)):undefined;
  return { ...(options.translation&&!texts?{baseTranslation:edition}:{}),...(namedTranslationCredits.length?{namedTranslationCredits}:{}),title: project.title, chapters, matter: printedMatter, projectIntros: articles.filter(article => article.scope === "project"), notices, articleIds: articleSource.flatMap(article => article.id ? [article.id] : []),...(researchAppendices?{researchAppendices}:{}) };
}

type ScopedArticle = PrintIntro & {
  key: string; id?: number; scope: string; book_id?: number | null; chapter_id?: number | null;
  sections?: {title:string} | null; chapters?: {number:number;book_id:number} | null;
};
const articlePageSize = 200;
const missingSchema = (result: Result) => !!result.error &&
  ["42P01","42703","PGRST200","PGRST204","PGRST205"].includes(result.error.code ?? "");

async function readPages<T>(query: (start:number,end:number)=>PromiseLike<Result>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += articlePageSize) {
    const page = data<T[]>(await query(from,from+articlePageSize-1));
    rows.push(...page);
    if (page.length < articlePageSize) return rows;
  }
}

async function loadExportArticles(db: DB, project: number): Promise<ScopedArticle[]> {
  type NewArticle = Omit<ScopedArticle, "key"> & {id:number};
  const base = "id,scope,book_id,chapter_id,title,body,body_doc,sections(title),chapters(number,book_id)";
  const modern = (fields:string,start:number,end:number) => db.from("chapter_intro_articles").select(fields)
    .eq("project_id",project).order("position").order("id").range(start,end);
  const all = async <T>(first: Result, next: (start:number,end:number)=>PromiseLike<Result>) =>
    readPages<T>((start,end)=>start===0?Promise.resolve(first):next(start,end));
  let selectedFields = base, newer: Result = {data:null,error:null};
  for (const added of [",hide_title,at_end", ",hide_title", ""]) {
    selectedFields = base + added;
    newer = await modern(selectedFields,0,articlePageSize-1);
    if (!missingSchema(newer)) break;
  }
  if (!missingSchema(newer)) {
    return (await all<NewArticle>(newer,(a,b)=>modern(selectedFields,a,b)))
      .map(row=>({...row,key:`article:${row.id}`}));
  }
  // Pre-scope databases may have only chapter articles and older introductions.
  const chapterQuery = (a:number,b:number) => db.from("chapter_intro_articles")
    .select("id,chapter_id,title,body,body_doc,chapters(number,book_id)").eq("project_id",project).order("id").range(a,b);
  const chapter = await chapterQuery(0,articlePageSize-1);
  const [chapterRows, bookRows, projectRows] = await Promise.all([
    missingSchema(chapter)
      ? readPages<PrintIntro & {chapter_id:number;chapters:ScopedArticle["chapters"]}>((a,b)=>db.from("chapter_introductions")
        .select("chapter_id,body,body_doc,chapters(number,book_id)").eq("project_id",project).order("chapter_id").range(a,b))
        .then(rows=>rows.map(row=>({...row,scope:"chapter",key:`legacy-chapter:${row.chapter_id}` })))
      : all<NewArticle>(chapter,chapterQuery).then(rows=>rows.map(row=>({...row,scope:"chapter",key:`article:${row.id}` }))),
    readPages<PrintIntro & {book_id:number}>((a,b)=>db.from("book_introductions").select("book_id,title,body,body_doc")
      .eq("project_id",project).order("book_id").range(a,b)),
    db.from("project_introductions").select("body,body_doc").eq("project_id",project),
  ]);
  return [
    ...optional<PrintIntro[]>(projectRows, []).map(row=>({...row,scope:"project",key:"legacy-project"})),
    ...bookRows.map(row=>({...row,scope:"book",key:`legacy-book:${row.book_id}`})),
    ...chapterRows,
  ];
}

export async function loadExportArticlePicker(db: DB, project: number, books: ExportBook[]) {
  const articles = await loadExportArticles(db, project);
  const titles = new Map(books.map(book=>[book.id,book.title]));
  const targets = new Set<number>();
  for (const article of articles) collectArticleTargets(article.body_doc, targets);
  let referencesComplete = true;
  if (articles.some(article=>article.id)) try {
    for(let from=0; ; from+=articlePageSize) {
      const result = await db.from("commentaries").select("body_doc").eq("project_id",project)
        .not("body_doc","is",null).order("id").range(from,from+articlePageSize-1);
      const rows = data<{body_doc:unknown}[]>(result);
      for (const row of rows) collectArticleTargets(row.body_doc, targets);
      if (rows.length < articlePageSize) break;
    }
  } catch { referencesComplete = false; }
  const rows: ExportArticle[] = articles.map(row=>{
    const scope = row.scope === "project" ? "Project"
      : row.scope === "book" ? titles.get(row.book_id ?? 0) ?? "Book"
      : row.scope === "parashah" ? row.sections?.title ?? "Parshah"
      : row.chapters ? `${titles.get(row.chapters.book_id) ?? "Chapter"} ${row.chapters.number}` : "Chapter";
    return {key:row.key, title:row.title || "Untitled article", scope, referenced:!!row.id && targets.has(row.id)};
  });
  return {rows,referencesComplete};
}
