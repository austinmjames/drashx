import { EmptyState } from "@/app/components/empty-state";
import { pageFrame } from "@/app/components/page-frame";
import { PageHeader } from "@/app/components/page-header";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { segmentClass, segmentTrackClass } from "@/app/components/segment-class";
import { ProjectLoading } from "@/app/components/project-loading";
import { StatusNotice } from "@/app/components/status-notice";
import { memberNames } from "@/lib/collaboration-identity";
import { displayExportBook } from "@/lib/export-book-picker";
import { loadAccountShell } from "@/lib/account-shell";
import { loadExportProject } from "@/lib/project-export-data";
import { projectTool, type DocumentKind } from "@/lib/project-tools";
import { listChapterReviews, listRevisions, loadBookText, loadToolChapter, readProjectDocument } from "@/lib/project-tools-server";
import { listProjectLanguages, readBackTranslations, readLanguageVerses } from "@/lib/project-languages";
import { projectPassageHref } from "@/lib/project-passage";
import { publicBooks } from "@/lib/scripture";
import { checkPunctuation } from "@/lib/translation-punctuation";
import { checkTranslationConsistency } from "@/lib/translation-consistency";
import { checkTerms } from "@/lib/term-check";
import { checkTranslationText } from "@/lib/translation-text-check";
import { requireProjectTools } from "../access";
import { AlignmentTool } from "../alignment-tool";
import { ApprovalsTool } from "../approvals-tool";
import { ChecksReport, Section, type ChecksInput } from "../checks-report";
import { CheckFilter } from "../check-filter";
import { PunctuationChecks, TextChecks } from "../text-checks";
import { DocumentList } from "../document-list";
import { LanguageBar, LanguageChapter } from "../languages-tool";
import { HistoryTool } from "../history-tool";
import { OutlineTool } from "../outline-tool";
import { PassagePicker, type PickerBook } from "../passage-picker";

type Props = { params: Promise<{ slug: string; tool: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `${projectTool((await params).tool)?.name ?? "Project tools"} · DrashX`, robots: { index: false, follow: false } };
}
export default function Page(props: Props) {
  return <Suspense fallback={<ProjectLoading view="detail" />}><Tool {...props} /></Suspense>;
}

const unreadable = <StatusNotice tone="error" retry>This could not be loaded. Nothing was changed.</StatusNotice>;
async function Tool({ params, searchParams }: Props) {
  const { slug, tool: key } = await params, tool = projectTool(key);
  if (!tool) notFound();
  const { canEdit } = await requireProjectTools(slug);
  if (tool.key === "history" && !canEdit) notFound();
  return <main className={pageFrame()}>
    <PageHeader title={tool.name} back={{href:`/projects/${encodeURIComponent(slug)}/tools`,label:"Back to project tools"}}/>
    <ToolBody slug={slug} tool={tool.key} search={await searchParams} />
  </main>;
}

/** History of the whole project, or of one chapter. The choice is in the address. */
function HistoryScope({ slug, chapter }: { slug: string; chapter: boolean }) {
  const path = `/projects/${encodeURIComponent(slug)}/tools/history`;
  return <nav aria-label="Show history for" className={`${segmentTrackClass} grid w-full max-w-sm grid-cols-2`}>
    <Link className={segmentClass} href={path} aria-current={chapter ? undefined : "page"}>Whole project</Link>
    <Link className={segmentClass} href={`${path}?book=genesis&chapter=1`} aria-current={chapter ? "page" : undefined}>One chapter</Link>
  </nav>;
}
/** All checks for one chapter, or missing text across the whole book. */
function ChecksScope({ path, book, whole = false }: { path: string; book: string; whole?: boolean }) {
  return <nav aria-label="Check" className={`${segmentTrackClass} grid w-full max-w-sm grid-cols-2`}>
    <Link className={segmentClass} href={`${path}?book=${book}`} aria-current={whole ? undefined : "page"}>One chapter</Link>
    <Link className={segmentClass} href={`${path}?book=${book}&scope=book`} aria-current={whole ? "page" : undefined}>Whole book</Link>
  </nav>;
}
async function HistoryList({ slug, chapter = null }: { slug: string; chapter?: number | null }) {
  const { supabase, project } = await requireProjectTools(slug);
  const [items, names] = await Promise.all([listRevisions(supabase, project.id, null, chapter), supabase.rpc("studio_member_names", { p_project: project.id })]);
  return items ? <HistoryTool key={chapter} project={project.id} slug={slug} chapter={chapter} initial={items} names={Object.fromEntries(memberNames(names.error ? null : names.data))} /> : unreadable;
}
async function ChapterHistory({ slug, book: asked, chapter: wanted }: { slug: string; book: string | string[]; chapter?: string | string[] }) {
  const { supabase } = await requireProjectTools(slug);
  const [access, account] = await Promise.all([loadExportProject(slug), loadAccountShell()]);
  if (access.kind !== "ok") notFound();
  const books: PickerBook[] = access.books.map(book => ({ slug: book.slug, title: displayExportBook(book, account.readerNaming), chapters: book.chapterCount }));
  const book = access.books.find(item => item.slug === asked) ?? access.books[0];
  if (!book) return <EmptyState>No books are available yet.</EmptyState>;
  const number = Number(wanted), chapter = Number.isInteger(number) && number >= 1 && number <= book.chapterCount ? number : 1;
  const { data } = await supabase.from("chapters").select("id").eq("book_id", book.id).eq("number", chapter).maybeSingle();
  return <><PassagePicker books={books} book={book.slug} chapter={chapter} />{data ? <HistoryList slug={slug} chapter={data.id} /> : unreadable}</>;
}

async function ToolBody({ slug, tool, search }: { slug: string; tool: string; search: Record<string, string | string[] | undefined> }) {
  const { supabase, project } = await requireProjectTools(slug);
  const lists: Partial<Record<string, DocumentKind>> = { sources: "sources", glossary: "glossary", "style-guide": "style_guide" };
  const kind = lists[tool];
  if (kind === "sources" || kind === "glossary" || kind === "style_guide") {
    const document = await readProjectDocument(supabase, project.id, kind);
    return document ? <DocumentList project={project.id} kind={kind} initial={document} /> : unreadable;
  }
  if (tool === "outline") {
    const [document, access, account] = await Promise.all([readProjectDocument(supabase, project.id, "outline"), loadExportProject(slug), loadAccountShell()]);
    if (access.kind !== "ok") notFound();
    const books: PickerBook[] = access.books.map(book => ({ slug: book.slug, title: displayExportBook(book, account.readerNaming), chapters: book.chapterCount }));
    return document ? <OutlineTool project={project.id} slug={slug} books={books} initial={document} /> : unreadable;
  }
  if (tool === "history") {
    const scope = <HistoryScope slug={slug} chapter={Boolean(search.book)} />;
    if (search.book) return <>{scope}<ChapterHistory slug={slug} book={search.book} chapter={search.chapter} /></>;
    return <>{scope}<HistoryList slug={slug} /></>;
  }

  const [access, account] = await Promise.all([loadExportProject(slug), loadAccountShell()]);
  if (access.kind !== "ok") notFound();
  const books: PickerBook[] = access.books.map(book => ({ slug: book.slug, title: displayExportBook(book, account.readerNaming), chapters: book.chapterCount }));
  const asked = access.books.find(book => book.slug === search.book), book = asked ?? access.books.find(item => access.legacyIds.includes(item.id)) ?? access.books[0];
  if (!book) return <EmptyState>No books are available yet.</EmptyState>;
  if (tool === "approvals") {
    const [reviews, chapters, names] = await Promise.all([
      listChapterReviews(supabase, project.id), supabase.from("chapters").select("id,number").eq("book_id", book.id).order("number"), supabase.rpc("studio_member_names", { p_project: project.id }),
    ]);
    if (!reviews || chapters.error) return unreadable;
    return <><PassagePicker books={books} book={book.slug} /><ApprovalsTool key={book.slug} project={project.id} slug={slug} book={book.slug} chapters={chapters.data} initial={reviews} names={Object.fromEntries(memberNames(names.error ? null : names.data))} /></>;
  }

  const checksPath = `/projects/${encodeURIComponent(slug)}/tools/checks`, bookTitle = displayExportBook(book, account.readerNaming);
  const place = { slug, book: book.slug, title: bookTitle, chapterHref: (number: number) => `${checksPath}?book=${book.slug}&chapter=${number}` };
  if (tool === "checks" && search.scope === "book") {
    const found = await loadBookText(supabase, project.id, book).catch(() => null), text = found && checkTranslationText(found.verses), punctuation = found ? checkPunctuation(found.verses) : [];
    const slips = punctuation.reduce((total, item) => total + item.places.length, 0);
    const problems = text?.issues.reduce((total, item) => total + item.places.length, 0) ?? 0;
    return <><ChecksScope path={checksPath} book={book.slug} whole /><PassagePicker books={books} book={book.slug} keep={{ scope: "book" }} />
      {text ? <CheckFilter sections={[
        { id: "text", title: "Missing text", found: problems, node: <Section title="Missing text" count={`${problems} ${problems === 1 ? "verse" : "verses"}`}><TextChecks check={text} place={place} whole /></Section> },
        { id: "punctuation", title: "Spacing and punctuation", found: slips, node: <Section title="Spacing and punctuation" count={`${slips} ${slips === 1 ? "issue" : "issues"}`}><PunctuationChecks issues={punctuation} edited={found.verses.filter(verse => verse.own?.trim()).length} place={place} whole /></Section> },
      ]} /> : unreadable}</>;
  }

  const wanted = Number(search.chapter), chapter = asked && Number.isInteger(wanted) && wanted >= 1 && wanted <= book.chapterCount ? wanted : 1;
  const loaded = await loadToolChapter(supabase, project.id, book, chapter, tool === "checks").catch(() => null);
  if (!loaded) return <><PassagePicker books={books} book={book.slug} chapter={chapter} />{unreadable}</>;
  if (tool === "languages") {
    const found = await listProjectLanguages(supabase, project.id);
    if (!found) return unreadable;
    const tag = found.languages.find(item => item.tag === search.language)?.tag ?? found.languages[0]?.tag ?? null;
    if (!tag) return <><LanguageBar project={project.id} initial={found} tag={null} downloadHref={null} /><p className="text-sm text-fg-secondary">{found.canManage ? "Add a language to start translating." : "No languages have been added yet."}</p></>;
    const [stored, back] = await Promise.all([readLanguageVerses(supabase, project.id, tag, book.id, chapter), readBackTranslations(supabase, project.id, tag, book.id, chapter)]), checking = search.view === "back" && back !== null;
    return <><LanguageBar project={project.id} initial={found} tag={tag} downloadHref={`/projects/${encodeURIComponent(slug)}/languages/${tag}/${book.slug}`} />
      <PassagePicker books={books} book={book.slug} chapter={chapter} keep={{ language: tag, ...(checking ? { view: "back" } : {}) }} />
      {stored ? <LanguageChapter key={`${tag}/${book.slug}/${chapter}/${checking}`} project={project.id} tag={tag} chapter={loaded} stored={stored} back={back} checking={checking} canTranslate={found.canTranslate} /> : unreadable}</>;
  }
  if (tool === "alignment") {
    const verse = loaded.verses.find(item => item.label === search.verse) ?? loaded.verses[0];
    const document = verse && await readProjectDocument(supabase, project.id, "alignment", verse.osis);
    return <><PassagePicker books={books} book={book.slug} chapter={chapter} verse={verse?.label} verses={loaded.verses.map(item => item.label)} />
      {document ? <AlignmentTool key={verse.osis} project={project.id} verse={verse} language={loaded.language} initial={document} /> : unreadable}</>;
  }
  const [glossary, style, alignments] = await Promise.all([readProjectDocument(supabase, project.id, "glossary"), readProjectDocument(supabase, project.id, "style_guide"), supabase.rpc("list_project_alignments", { p_project: project.id })]);
  if (!glossary || !style || alignments.error) return <><PassagePicker books={books} book={book.slug} chapter={chapter} />{unreadable}</>;
  const terms = checkTerms([
    ...glossary.body.map(entry => ({ term: entry.term, rendering: entry.translation, language: entry.locale, exact: entry.caseRule === "exact" })),
    ...style.body.map(entry => ({ term: entry.term, rendering: entry.rendering, language: entry.language })),
  ], loaded.verses.map(verse => ({ ref: verse.label, language: loaded.language, original: verse.original, lemmas: verse.lemmas, translation: verse.translation })));
  const words = (tokens: string[], ranges: { start: number; end: number }[]) => ranges.map(range => tokens.slice(range.start, range.end + 1).join(" ")).join(" … ");
  const occurrences = (alignments.data as { key: string; body: { source: string[]; target: string[]; links: { id: string; source: { start: number; end: number }[]; target: { start: number; end: number }[] }[] }[] }[])
    .flatMap(({ key, body }) => body.flatMap(item => item.links.map(link => ({ id: `${key}:${link.id}`, term: words(item.source, link.source), rendering: words(item.target, link.target), ref: key.replace(".", " ").replace(".", ":") }))));
  const consistency = checkTranslationConsistency(occurrences).findings.map(finding => ({ term: finding.term, renderings: finding.renderings.map(group => ({ form: group.form, refs: group.refs })) }));
  const checked = loaded.verses.map(({ number, label, omitted, base, fromSelected, translation, edited }) => ({ chapter, number, label, omitted, base, fromSelected, ...(edited ? { own: translation } : {}) }));
  const verseHref = (ref: string) => projectPassageHref(slug, book.slug, chapter, Number.parseInt(ref, 10));
  // Linked words are kept by their standard reference, "Gen 1:3". Only this project's books have a page to open.
  const linkedHref = (ref: string) => {
    const at = /^(\S+) (\d+):(\d+)/u.exec(ref), slugOf = at && publicBooks().find(item => item.osis === at[1])?.slug;
    return slugOf && access.books.some(item => item.slug === slugOf) ? projectPassageHref(slug, slugOf, Number(at[2]), Number(at[3])) : null;
  };
  const input: ChecksInput = { text: checkTranslationText(checked), punctuation: checkPunctuation(checked), verses: loaded.verses.map(({ label, base, translation, edited }) => ({ label, base, translation, edited })), terms, consistency, rules: glossary.body.length + style.body.length, language: loaded.language };
  return <><ChecksScope path={checksPath} book={book.slug} /><PassagePicker books={books} book={book.slug} chapter={chapter} /><ChecksReport input={input} place={place} verseHref={verseHref} linkedHref={linkedHref} title={`${bookTitle} ${chapter}`} editorHref={`/projects/${encodeURIComponent(slug)}/commentary/${book.slug}/${chapter}`} /></>;
}
