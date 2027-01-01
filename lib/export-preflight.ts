// Claude (#200): the publishing preflight checklist.
// Pure and deterministic. It reads only what the export already includes, and its notices go to the
// person exporting, never into the file or telemetry.
import counts from "@/data/versification/counts.json";
import { parseArticleReference } from "./article-reference";
import { ExportProblem, type PreflightNotice, type PreflightPlace } from "./export-problem";
import type { ExportData, PrintIntro } from "./project-export-data";
import { footnoteNode, readFootnoteBody } from "./manuscript-footnotes";
import { hasPrintableChapter, type ExportOptions } from "./project-export-options";
import type { PageFinding } from "./project-export-pdf";
import { projectPassageHref } from "./project-passage";
import type { ParsedReference } from "./references";
import { buildScriptureReferenceIndex, type IndexedReference } from "./scripture-reference-index";
import { canonicalVerseAddresses, resolvesEnglishNumbering, type VerseNumbering } from "./verse-numbering";

export type PreflightFinding =
  | { code: "empty-manuscript" }
  // `position` is the 1-based place of the book in the selection, never a database id.
  | { code: "book-without-printable-content"; position: number };

export type PreflightResult = { ok: boolean; findings: PreflightFinding[] };

type PreflightChapter = Parameters<typeof hasPrintableChapter>[0] & { book: { id: number } };

// Scope the export will actually include, in selection order and without duplicates.
export function selectedBookIds(options: Pick<ExportOptions, "range" | "book" | "bookIds">): number[] {
  const ids = options.range === "project" ? options.bookIds : [options.book];
  return [...new Set(ids)];
}

export function exportPreflight(
  data: { chapters: readonly PreflightChapter[] },
  options: Pick<ExportOptions, "range" | "book" | "bookIds" | "commentary" | "original" | "translation">,
): PreflightResult {
  const withContent = new Set<number>();
  for (const chapter of data.chapters) {
    // Same predicate the exporter uses, so the check cannot drift from the output.
    if (hasPrintableChapter(chapter, options)) withContent.add(chapter.book.id);
  }
  const findings: PreflightFinding[] = [];
  const scope = selectedBookIds(options);
  if (!scope.some(id => withContent.has(id))) findings.push({ code: "empty-manuscript" });
  else scope.forEach((id, index) => {
    if (!withContent.has(id)) findings.push({ code: "book-without-printable-content", position: index + 1 });
  });
  return { ok: findings.length === 0, findings };
}

export type PreflightAdvice = { blocking: string | null; warnings: PreflightNotice[] };

const MAX_TITLE = 80, MAX_LABEL = 60, MAX_PLACES = 5, MAX_DEPTH = 40;
const clip = (text: string, limit = MAX_LABEL) => {
  const clean = [...text.replace(/[\s\p{Cc}]+/gu, " ").trim()];
  return clean.length > limit ? clean.slice(0, limit - 1).join("").trimEnd() + "\u2026" : clean.join("");
};

// Plain-language text for the Export preview. `titles` are the display names of the selected books
// in selection order (as returned by selectedBookIds); a missing title falls back to its position.
export function describePreflight(result: PreflightResult, titles: readonly (string | undefined)[] = []): PreflightAdvice {
  if (result.findings.some(finding => finding.code === "empty-manuscript")) return { warnings: [],
    blocking: "Nothing in this selection has printable content with the current settings, so the export cannot be built. Include original text, translation or commentary, or choose a different book or range." };
  const places = result.findings.flatMap(finding => finding.code === "empty-manuscript" ? []
    : [{ label: clip(titles[finding.position - 1] ?? "", MAX_TITLE) || `Book ${finding.position} in your selection` }]);
  return { blocking: null, warnings: notice(places, "Nothing to print with these settings, so left out:") };
}

function notice(places: readonly PreflightPlace[], text: string): PreflightNotice[] {
  const unique = [...new Map(places.map(place => [place.label, place])).values()];
  return unique.length ? [{ text, places: unique.slice(0, MAX_PLACES), ...(unique.length > MAX_PLACES ? { more: unique.length - MAX_PLACES } : {}) }] : [];
}

const verseCounts: Readonly<Partial<Record<string, number[]>>> = counts;
/** True only when no numbering in use has the verse. Books without a verse table are checked by chapter alone. */
export function impossibleReference(ref: ParsedReference, chapterCount: ReadonlyMap<string, number> = new Map()): boolean {
  if (ref.chapter === null) return false;
  const table = Object.hasOwn(verseCounts, ref.osis) ? verseCounts[ref.osis] : undefined;
  if (!table) { const last = chapterCount.get(ref.osis); return last !== undefined && ref.chapter > last; }
  const exists = (verse: number) => verse > 0 && verse <= (table[ref.chapter! - 1] ?? 0)
    || resolvesEnglishNumbering(ref.osis) && canonicalVerseAddresses("english", ref.osis, { chapter: ref.chapter!, verse }).length > 0;
  return [ref.verseStart, ref.verseEnd].some(verse => verse !== null && !exists(verse));
}

/** A passage across chapters is checked at each end, in that end's own chapter. */
const passageEnds = (ref: IndexedReference): ParsedReference[] => ref.chapterEnd
  ? [{ ...ref, verseEnd: ref.verseStart }, { ...ref, chapter: ref.chapterEnd, verseStart: ref.verseEnd }] : [ref];

type Node = { type?: string; text?: string; attrs?: Record<string, unknown>; content?: Node[] };
function nodes(node: unknown, visit: (node: Node) => void, depth = 0) {
  if (!node || typeof node !== "object" || depth > MAX_DEPTH) return;
  visit(node as Node);
  const { content } = node as Node;
  if (Array.isArray(content)) for (const child of content) nodes(child, visit, depth + 1);
}
const isDocument = (doc: unknown): doc is Node => !!doc && typeof doc === "object" && (doc as Node).type === "doc" && Array.isArray((doc as Node).content);

export type PreflightContext = { slug: string; numbering: VerseNumbering; options: Pick<ExportOptions, "commentary" | "translation" | "sidenotes"> };
type Written = { place: PreflightPlace; body: string; doc?: unknown; lemma?: string | null; title?: string | null; notes?: readonly { sort_order: number; body: string }[]; translation?: boolean };

/** Every piece of the project's own writing that this export prints, with where to edit it. */
function writing(data: ExportData, { slug, numbering, options }: PreflightContext): Written[] {
  const found: Written[] = [];
  const article = (row: PrintIntro) => {
    const id = /^article:(\d+)$/u.exec(row.key ?? "")?.[1];
    found.push({ place: { label: clip(row.title || "Untitled article"), ...(id ? { href: `/projects/${encodeURIComponent(slug)}/articles/${id}` } : {}) },
      body: row.body, doc: row.body_doc, title: row.hide_title ? null : row.title });
  };
  for (const page of data.matter) found.push({ place: { label: clip(page.title) }, body: "", doc: page.content, notes: page.project_page_footnotes });
  (data.projectIntros ?? (data.projectIntro ? [data.projectIntro] : [])).forEach(article);
  for (const chapter of data.chapters) {
    (chapter.bookIntros ?? (chapter.bookIntro ? [chapter.bookIntro] : [])).forEach(article);
    for (const group of chapter.parshahArticleGroups ?? []) group.articles.forEach(article);
    (chapter.chapterIntros ?? (chapter.chapterIntro ? [chapter.chapterIntro] : [])).forEach(article);
    for (const group of chapter.endArticles ?? []) group.articles.forEach(article);
    for (const verse of chapter.verses) {
      const place = versePlace(slug, numbering, chapter.book, chapter.number, verse.label, verse.reference);
      if (options.translation && verse.translation) found.push({ place, body: verse.translation, notes: verse.footnotes, translation: true });
      if (options.commentary) for (const note of verse.notes) if (options.sidenotes || note.kind !== "sidenote") {
        found.push({ place, body: note.body, doc: note.body_doc, lemma: note.lemma, title: note.title, notes: note.commentary_footnotes ?? [] });
      }
    }
  }
  return found;
}

function versePlace(slug: string, numbering: VerseNumbering, book: { slug?: string; osis?: string; title: string }, chapter: number, label: string, reference?: string): PreflightPlace {
  const name = `${book.title} ${reference ?? `${chapter}:${label}`}`;
  if (!book.slug) return { label: name };
  const shown = /^(?:(\d+):)?(\d+)/u.exec(label);
  const typed = { chapter: Number(shown?.[1] ?? chapter), verse: shown ? Number(shown[2]) : 0 };
  const saved = numbering === "english" && book.osis ? canonicalVerseAddresses("english", book.osis, typed)[0] : typed;
  return { label: name, ...(saved ? { href: projectPassageHref(slug, book.slug, saved.chapter, saved.verse || undefined) } : {}) };
}

/** What the text itself gets wrong. Throws ExportProblem for content the export cannot print at all. */
export function contentPreflight(data: ExportData, context: PreflightContext, books: readonly { osis?: string; chapterCount: number }[]): PreflightNotice[] {
  const chapterCount = new Map<string, number>();
  for (const { osis, chapterCount: last } of books) if (osis) chapterCount.set(osis, Math.max(last, chapterCount.get(osis) ?? 0));
  const known = data.articleIds && new Set(data.articleIds);
  const rows = writing(data, context);
  const printed = new Set(rows.flatMap(row => row.place.href?.match(/\/articles\/(\d+)$/u)?.slice(1).map(Number) ?? []));
  const found = { reference: [], unread: [], marker: [], deleted: [], left: [], image: [], page: [] } as Record<"reference" | "unread" | "marker" | "deleted" | "left" | "image" | "page", PreflightPlace[]>;
  const at = (place: PreflightPlace, what: string): PreflightPlace => ({ ...place, label: `${place.label} (${clip(what, 40)})` });
  for (const row of rows) {
    const doc = isDocument(row.doc) ? row.doc : undefined;
    const text: string[] = doc ? [] : [row.body], footnotes = (row.notes ?? []).map(note => note.body);
    if (doc) nodes(doc, node => {
      if (node.type === "text" && typeof node.text === "string") text.push(node.text);
      if (node.type === footnoteNode) footnotes.push(readFootnoteBody(node.attrs?.body) ?? "");
      if (node.type === "image") found.image.push(row.place);
      if (node.type === "pageReference") found.page.push(row.place);
      if (node.type === "articleReference" && known) {
        const target = parseArticleReference(node.attrs);
        if (target && !known.has(target.articleId)) found.deleted.push(at(row.place, target.label));
        else if (target && !printed.has(target.articleId)) found.left.push(at(row.place, target.label));
      }
    });
    // The export prints a marker with no matching footnote as it was typed.
    const notes = new Set(row.notes?.map(note => note.sort_order));
    if (text.some(part => [...part.matchAll(/\{\{fn:(\d+)\}\}/gu)].some(([, n]) => !notes.has(Number(n))))) found.marker.push(row.place);
    if (row.translation) continue; // Scripture wording is not a citation.
    const index = buildScriptureReferenceIndex({ commentary: [{ lemma: row.lemma, title: row.title, body: row.body, body_doc: row.doc, commentary_footnotes: footnotes.map(body => ({ body })) }] });
    for (const entry of index.entries) if (passageEnds(entry.ref).some(ref => impossibleReference(ref, chapterCount))) found.reference.push(at(row.place, entry.label));
    for (const skipped of index.skipped) found[skipped.reason === "unread-range" ? "unread" : "reference"].push(at(row.place, skipped.text));
  }
  if (found.image.length) throw new ExportProblem("Images cannot be exported yet. Remove the image from:", { places: found.image });
  if (found.page.length) throw new ExportProblem("Page links cannot be exported yet. Remove the link from:", { places: found.page });
  return [
    ...notice(found.reference, "These references point to verses that do not exist. Correct them in:"),
    ...notice(found.unread, "These passages cannot be read in full, so the Scripture index leaves them out. Check them in:"),
    ...notice(found.deleted, "These links go to deleted articles. Remove or replace them in:"),
    ...notice(found.left, "These links go to articles left out of this export. Include the article, or remove the link in:"),
    ...notice(found.marker, "A footnote marker has no footnote, so the marker prints as typed. Fix it in:"),
    ...notice((data.researchAppendices ?? []).filter(row => row.empty).map(row => ({ label: clip(row.title) })), "Nothing to show yet, so the page prints with only a title:"),
  ];
}

/** Turns a measured block into a place to edit. */
export function pagePlace(finding: PageFinding, data: ExportData, context: Pick<PreflightContext, "slug" | "numbering">): PreflightPlace {
  if (finding.chapter && finding.verse) {
    const chapter = data.chapters.find(row => row.book.title === finding.title && row.number === finding.chapter);
    const verse = chapter?.verses.find(row => row.label === finding.verse);
    if (chapter) return versePlace(context.slug, context.numbering, chapter.book, chapter.number, finding.verse, verse?.reference);
    return { label: `${finding.title} ${finding.chapter}:${finding.verse}` };
  }
  const label = `${finding.title}${finding.chapter ? ` ${finding.chapter}` : ""}`;
  return { label: finding.start ? `${label} (${clip(finding.start, 40)})` : label };
}

export function pageNotices(findings: readonly PageFinding[], place: (finding: PageFinding) => PreflightPlace): PreflightNotice[] {
  const of = (kind: PageFinding["kind"]) => findings.filter(row => row.kind === kind);
  return [
    ...notice(of("long-note").map(place), "These footnotes fill more than a quarter of the page. Shorten them, or move the text into the commentary:"),
    ...notice(of("gap").map(row => { const at = place(row); return { ...at, label: `${at.label}, page ${row.page}` }; }),
      "A long passage or its footnotes moved to the next page and left a large gap before it. Shorten or split:"),
  ];
}

export function overflowProblem(findings: readonly PageFinding[], place: (finding: PageFinding) => PreflightPlace): ExportProblem | null {
  const places = findings.filter(row => row.kind === "overflow").map(place);
  return places.length ? new ExportProblem("Too long for one page, even alone. Split or shorten it, or choose a larger trim:", { places }) : null;
}

/** The details travel in a response header, so drop places from the longest list until they fit. */
export function encodeNotices(notices: readonly PreflightNotice[], limit = 6000): string {
  const rows = notices.map(row => ({ ...row, places: row.places && [...row.places] }));
  for (;;) {
    const text = encodeURIComponent(JSON.stringify(rows));
    const longest = rows.reduce<(typeof rows)[number] | undefined>((a, b) => (b.places?.length ?? 0) > (a?.places?.length ?? 0) ? b : a, undefined);
    if (text.length <= limit || !longest?.places?.length) return text;
    longest.places.pop();
    longest.more = (longest.more ?? 0) + 1;
  }
}

/** The same limits for a blocking problem, as sent to the studio. */
export function problemPlaces(places: readonly PreflightPlace[] | undefined): Pick<PreflightNotice, "places" | "more"> {
  const [row] = notice(places ?? [], "");
  return row ? { places: row.places, ...(row.more ? { more: row.more } : {}) } : {};
}
