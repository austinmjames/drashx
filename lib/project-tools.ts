// Project tools (#156, #157, #159, #160, #183-#188, #199, #201): the tool list and the one validation
// step every stored document passes, on the client before saving and again on the server.
import { normalizeCitations, readStoredCitations, type CitationIssue, type CitationRecord } from "./citation-records";
import { validateGlossaryEntries, type GlossaryEntry, type GlossaryIssue } from "./glossary-entries";
import { parseParagraphStyles } from "./export-paragraph-styles";
import { buildOutline } from "./outline-tree";
import { VERSE_LAYOUTS, type ExportOptions } from "./project-export-options";
import { KDP_HARDCOVER_TRIMS } from "./print";
import { normalizeStyleGuide, type StyleGuideEntry, type StyleGuideIssue } from "./style-guide-entries";
import { validateAlignmentFixture, type AlignmentLinkInput } from "./token-alignment";

export const PROJECT_TOOLS = [
  { key: "sources", name: "Sources", description: "Keep the books, essays, articles and web pages you cite, and build a bibliography." },
  { key: "outline", name: "Outline", description: "Plan the parts and chapters of your book." },
  { key: "glossary", name: "Glossary", description: "Choose how each term should be translated." },
  { key: "style-guide", name: "Style guide", description: "Write down translation rules with examples." },
  { key: "alignment", name: "Word alignment", description: "Match original words to the words in your translation." },
  { key: "checks", name: "Translation checks", description: "Find untranslated verses and terms that differ from your glossary." },
  { key: "languages", name: "Languages", description: "Translate verses into languages other than English." },
  { key: "approvals", name: "Approvals", description: "Send chapters for review and record approval." },
  { key: "history", name: "Version history", description: "Compare and restore earlier wording." },
] as const;
export type ProjectToolKey = typeof PROJECT_TOOLS[number]["key"];
export const projectTool = (key: string) => PROJECT_TOOLS.find(tool => tool.key === key) ?? null;

export type DocumentKind = "sources" | "outline" | "glossary" | "style_guide" | "layouts" | "alignment";
export type ProjectDocument<T = unknown> = { canEdit: boolean; revision: number; body: T[]; /** Stored sources this version cannot read, exactly as stored. */ held?: unknown[] };

/** A section may name the chapter it covers. Older sections have no `book` or `chapter`. */
export type OutlineEntry = { id: string; parentId: string | null; sortOrder: number; title: string; book?: string; chapter?: number };
export type StoredAlignment = { source: string[]; target: string[]; links: AlignmentLinkInput[] };

// The page design only. Books, articles, title pages and credits belong to one export, not a template.
export const LAYOUT_KEYS = ["trim", "margins", "original", "translation", "commentary", "annotatedOnly", "sidenotes", "articlePlacement", "verseLayout", "verseColumns", "commentaryColumns", "footnoteColumns", "paragraphStyles"] as const;
export type LayoutSettings = Pick<ExportOptions, typeof LAYOUT_KEYS[number]>;
export type LayoutTemplate = { id: string; name: string; settings: LayoutSettings };

export const DOCUMENT_ITEM_LIMIT: Record<DocumentKind, number> = { sources: 2000, outline: 500, glossary: 2000, style_guide: 2000, layouts: 30, alignment: 1 };
const ID = /^[a-z0-9][a-z0-9-]{0,63}$/u;
const plain = (value: unknown, max: number) => {
  const text = typeof value === "string" ? value.normalize("NFC").replace(/\s+/gu, " ").trim() : "";
  return text && text.length <= max && !/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(text) ? text : null;
};

export function layoutSettings(options: ExportOptions): LayoutSettings {
  return Object.fromEntries(LAYOUT_KEYS.flatMap(key => options[key] === undefined ? [] : [[key, options[key]]])) as LayoutSettings;
}
/** Everything but the page design stays as it is. A template without a language layout or paragraph styles clears the old ones. */
export function applyLayout(options: ExportOptions, settings: LayoutSettings): ExportOptions {
  return { ...options, verseLayout: undefined, paragraphStyles: undefined, ...settings };
}
function layoutTemplate(raw: unknown): LayoutTemplate | null {
  const item = raw as Partial<LayoutTemplate> | null, name = plain(item?.name, 80), s = item?.settings as Partial<LayoutSettings> | undefined;
  if (!item || typeof item !== "object" || typeof item.id !== "string" || !ID.test(item.id) || !name || !s || typeof s !== "object") return null;
  const flags = ["original", "translation", "commentary", "annotatedOnly", "sidenotes"] as const, columns = ["verseColumns", "commentaryColumns", "footnoteColumns"] as const;
  if (!Number.isInteger(s.trim) || !KDP_HARDCOVER_TRIMS[s.trim!] || (s.margins !== "standard" && s.margins !== "minimal") || flags.some(key => typeof s[key] !== "boolean") ||
    columns.some(key => s[key] !== 1 && s[key] !== 2) || (s.articlePlacement !== "inline" && s.articlePlacement !== "separate") ||
    (s.verseLayout !== undefined && !VERSE_LAYOUTS.some(layout => layout.value === s.verseLayout)) || (!s.original && !s.translation && !s.commentary) || (s.paragraphStyles !== undefined && !parseParagraphStyles(s.paragraphStyles))) return null;
  return { id: item.id, name, settings: layoutSettings(s as ExportOptions) };
}

const fieldNames: Record<string, string> = {
  title: "title", authors: "authors", year: "year", isbn: "ISBN", doi: "DOI", url: "web address", accessed: "access date", note: "note", publisher: "publisher", place: "place",
  edition: "edition", editors: "editors", translators: "translators", series: "series", containerTitle: "journal or book title", volume: "volume", issue: "issue", pages: "pages", siteName: "site name",
};
export function citationProblem(issue: CitationIssue): string {
  const name = fieldNames[issue.field ?? ""] ?? "source";
  switch (issue.code) {
    case "blank-title": return "Enter a title.";
    case "duplicate-citation": return "This source is already in the list.";
    case "invalid-year": return "Enter the year as a number, such as 1937.";
    case "invalid-isbn": return "Check the ISBN. It needs 10 or 13 digits.";
    case "invalid-doi": return "Check the DOI. It starts with 10.";
    case "invalid-url": return "Enter a full web address that starts with https://.";
    case "invalid-date": return "Choose a valid access date.";
    case "too-many-authors": case "too-long": return `Shorten the ${name}.`;
    case "too-many-records": return "This list is full.";
    default: return `Check the ${name}.`;
  }
}
export function glossaryProblem(issue: GlossaryIssue): string {
  const messages: Partial<Record<GlossaryIssue["code"], string>> = {
    "invalid-term": "Enter a term of up to 200 characters.", "invalid-translation": "Enter a translation of up to 500 characters.",
    "invalid-context": "Shorten the context to 200 characters.", "invalid-locale": "Choose a language.", "too-many-entries": "This list is full.",
    "invalid-note": "Shorten the note to 2,000 characters.", "invalid-tags": "Use up to 10 tags of up to 40 characters each.",
  };
  return messages[issue.code] ?? (/duplicate|conflict/u.test(issue.code) ? "This term is already in the glossary for that language and context." : "Check this term.");
}
export function styleGuideProblem(issue: StyleGuideIssue): string {
  if (issue.code === "duplicate-term" || issue.code === "conflicting-term") return "This term already has a rule in that language.";
  if (issue.code === "too-many-entries") return "This list is full.";
  if (issue.field === "language") return "Choose a language.";
  const name = issue.field ?? "rule";
  return issue.code === "too-long" ? `Shorten the ${name}.` : issue.code === "blank-term" || issue.code === "blank-rendering" ? `Enter a ${name}.` : `Check the ${name}.`;
}

export type NormalizedDocument = { body: unknown[]; problem: string | null };
export function normalizeDocument(kind: DocumentKind, input: unknown): NormalizedDocument {
  const fail = (problem: string): NormalizedDocument => ({ body: [], problem });
  if (!Array.isArray(input)) return fail("These changes could not be read.");
  if (input.length > DOCUMENT_ITEM_LIMIT[kind]) return fail(`Keep this list to ${DOCUMENT_ITEM_LIMIT[kind].toLocaleString("en")} entries.`);
  if (kind === "sources") {
    const { records, issues } = normalizeCitations(input);
    return issues.length ? fail(citationProblem(issues[0])) : { body: records, problem: null };
  }
  if (kind === "glossary") {
    const { entries, issues } = validateGlossaryEntries(input);
    return issues.length ? fail(glossaryProblem(issues[0])) : { body: entries, problem: null };
  }
  if (kind === "style_guide") {
    const { entries, issues } = normalizeStyleGuide(input);
    return issues.length ? fail(styleGuideProblem(issues[0])) : { body: entries, problem: null };
  }
  if (kind === "outline") {
    const nodes = input.map(raw => {
      const n = raw as Partial<OutlineEntry> | null, title = plain(n?.title, 200);
      return n && typeof n.id === "string" && ID.test(n.id) && title ? { id: n.id, parentId: n.parentId ?? null, sortOrder: n.sortOrder, title, ...(n.book != null || n.chapter != null ? { book: n.book, chapter: n.chapter } : {}) } as OutlineEntry : null;
    });
    if (nodes.some(node => !node)) return fail("Give every heading a title of up to 200 characters.");
    if (nodes.some(node => node && "book" in node && !(typeof node.book === "string" && ID.test(node.book) && Number.isInteger(node.chapter) && node.chapter! >= 1 && node.chapter! <= 999))) return fail("Choose the chapter again and save.");
    return buildOutline(nodes as OutlineEntry[]).issues.length ? fail("This outline could not be read. Undo the last move and try again.") : { body: nodes, problem: null };
  }
  if (kind === "layouts") {
    const templates = input.map(layoutTemplate);
    if (templates.some(template => !template)) return fail("Give the template a name of up to 80 characters.");
    const names = templates.map(template => template!.name.toLocaleLowerCase("und"));
    return new Set(names).size !== names.length || new Set(templates.map(t => t!.id)).size !== names.length ? fail("A template with this name already exists.") : { body: templates, problem: null };
  }
  const item = input[0] as Partial<StoredAlignment> | undefined;
  if (!input.length) return { body: [], problem: null };
  const checked = validateAlignmentFixture({ sourceTokens: item?.source, targetTokens: item?.target, links: item?.links });
  if (checked.issues.length) return fail("Check the linked words and try again.");
  return { body: [{ source: checked.sourceTokens, target: checked.targetTokens, links: checked.links.map(({ id, source, target }) => ({ id, source, target })) }], problem: null };
}

export type DocumentBodies = { sources: CitationRecord; glossary: GlossaryEntry; style_guide: StyleGuideEntry; outline: OutlineEntry; layouts: LayoutTemplate; alignment: StoredAlignment };
/** A stored body that no longer validates is shown as unreadable, never silently emptied. In a list of sources only the affected ones are held back. */
export function parseDocument<K extends DocumentKind>(kind: K, value: unknown): ProjectDocument<DocumentBodies[K]> | null {
  const row = value as { canEdit?: unknown; revision?: unknown; body?: unknown } | null;
  if (!row || typeof row !== "object" || !Number.isSafeInteger(row.revision)) return null;
  if (kind === "sources" && Array.isArray(row.body) && row.body.length <= DOCUMENT_ITEM_LIMIT.sources) {
    const { records, held } = readStoredCitations(row.body);
    return { canEdit: row.canEdit === true, revision: row.revision as number, body: records as DocumentBodies[K][], ...(held.length ? { held } : {}) };
  }
  const { body, problem } = normalizeDocument(kind, row.body);
  return problem ? null : { canEdit: row.canEdit === true, revision: row.revision as number, body: body as DocumentBodies[K][] };
}

export const TERM_LANGUAGES = [{ value: "he", label: "Hebrew" }, { value: "grc", label: "Greek" }, { value: "arc", label: "Aramaic" }, { value: "ar", label: "Arabic" }, { value: "en", label: "English" }] as const;
export const languageName = (tag: string) => TERM_LANGUAGES.find(language => language.value === tag)?.label ?? tag;
/** The text catalog labels Biblical Hebrew "hbo". Browsers, fonts and the glossary use "he". */
export const readingLanguage = (code: string) => code === "hbo" ? "he" : code;
export const textDirection = (tag: string): "rtl" | "ltr" => ["he", "hbo", "arc", "ar", "fa", "ur", "yi", "syr"].includes(tag.split("-")[0]) ? "rtl" : "ltr";
