// Claude (#193): first slice of Microsoft Word export, a pure mapping from a printable manifest
// to Word-style paragraphs and runs. It is a data model only: no DOCX writer, no XML, no
// dependency, no export route and no PDF change. A later slice turns these paragraphs into
// WordprocessingML.
//
// The input mirrors what the exporter already prints (rich nodes: heading, paragraph, blockquote,
// bulletList, orderedList, listItem, text with bold/italic/underline marks, hardBreak; or plain
// text with line breaks). The output is built field by field from an allow-list and never spreads
// an input object, so discussion, comments, author ids or any other extra field on the input
// cannot reach it. Unknown marks are dropped and counted; unsupported nodes become issues.
//
// Hebrew and Greek runs are split out as their own runs (Hebrew marked right-to-left) using the
// same script ranges as the print renderer's `isolatedText`, so bidirectional text keeps its
// direction. Text is never normalized: points, cantillation, accents and direction marks survive.

import { proseDirection } from "./prose-direction";
export type WordRichNode = { type?: string; text?: string; attrs?: Record<string, unknown>; marks?: { type?: string }[]; content?: WordRichNode[] };
export type WordPrintableBlock = { rich?: WordRichNode; text?: string };
export type WordPrintableSection = { title: string; blocks: readonly WordPrintableBlock[] };
export type WordPrintable = { sections: readonly WordPrintableSection[] };

export type WordRun =
  | { break: true }
  // A real Word footnote, and an embedded picture; ids are assigned by the packager.
  | { note: number }
  | { image: { id: number; widthEmu: number; heightEmu: number; alt: string } }
  | { text: string; bold?: true; italic?: true; underline?: true; rtl?: true; lang?: "he" | "grc" };

export type WordParagraphStyle = "Heading1" | "Heading2" | "Normal" | "Quote" | "ScriptureQuote" | "BodyText" | "Bibliography";
// `id` tells separate lists apart (numbering restarts per list); `continued` marks a later
// paragraph of the same list item, which must not get its own bullet or number.
export type WordList = { id: number; kind: "bullet" | "number"; level: number; start?: number; format?: "decimal" | "lowerLetter" | "upperLetter"; continued?: true };
export type WordParagraph = {
  sectionIndex: number;
  style: WordParagraphStyle;
  direction: "ltr" | "rtl";
  // Set on a section's title paragraph so a writer can start that section on a new page.
  startsSection?: true;
  list?: WordList;
  // A second-level line of the contents page or an index.
  indented?: true;
  // Paragraphs of one table follow each other, row by row. Every cell has at least one.
  cell?: { table: number; row: number; column: number; columns: number; heading: boolean; rtl: boolean };
  runs: WordRun[];
};

export type WordMappingIssueCode = "unsupported-node" | "invalid-section" | "invalid-block" | "too-deep" | "too-many-paragraphs";
export type WordMappingIssue = { code: WordMappingIssueCode; section?: number; block?: number; node?: "image" | "pageReference" | "other" };
export type WordMapping = { paragraphs: WordParagraph[]; issues: WordMappingIssue[]; droppedMarks: number };

export const MAX_WORD_PARAGRAPHS = 100_000;
export const MAX_WORD_NESTING = 40;
const MAX_LIST_LEVEL = 8;

const HEBREW = "[\\u0590-\\u05ff\\ufb1d-\\ufb4f]";
const GREEK = "[\\u0370-\\u03ff\\u1f00-\\u1fff]";
// Runs of Hebrew (words joined by spaces or maqaf) and runs of Greek, as in the print renderer.
const SCRIPT_SPLIT = new RegExp(`(${HEBREW}+(?:[ \\u05be]+${HEBREW}+)*|${GREEK}+(?: +${GREEK}+)*)`, "u");
const MARKS = { bold: "bold", italic: "italic", underline: "underline" } as const;

export function paragraphDirection(runs: WordRun[]): "ltr" | "rtl" {
  return proseDirection(runs.map(run => ("text" in run ? run.text : "")).join(""));
}

export type WordFormat = { bold?: true; italic?: true; underline?: true };
const sameRun = (a: WordRun, b: WordRun) =>
  "text" in a && "text" in b && a.bold === b.bold && a.italic === b.italic && a.underline === b.underline && a.rtl === b.rtl && a.lang === b.lang;

// Adjacent runs with identical formatting and script merge, so output is compact and canonical.
export function pushRun(runs: WordRun[], run: WordRun) {
  const last = runs.at(-1);
  if (last && "text" in last && "text" in run && sameRun(last, run)) last.text += run.text;
  else runs.push(run);
}

export function textRuns(text: string, format: WordFormat): WordRun[] {
  const out: WordRun[] = [];
  text.split(SCRIPT_SPLIT).forEach((part, i) => {
    if (!part) return;
    const run: WordRun = { text: part, ...format };
    if (i % 2 === 1) {
      if (new RegExp(`^${HEBREW}`, "u").test(part)) { run.rtl = true; run.lang = "he"; } else run.lang = "grc";
    }
    pushRun(out, run);
  });
  return out;
}

export function mapPrintableToWord(manifest: WordPrintable): WordMapping {
  const paragraphs: WordParagraph[] = [];
  const issues: WordMappingIssue[] = [];
  let droppedMarks = 0;
  let capped = false;
  let listCount = 0;
  const sections: readonly unknown[] = manifest && Array.isArray(manifest.sections) ? manifest.sections : [];

  sections.forEach((raw, sectionIndex) => {
    const section = raw as WordPrintableSection;
    if (!raw || typeof raw !== "object" || typeof section.title !== "string" || !Array.isArray(section.blocks)) {
      issues.push({ code: "invalid-section", section: sectionIndex });
      return;
    }
    const add = (paragraph: Omit<WordParagraph, "sectionIndex" | "direction">): WordParagraph | null => {
      if (paragraphs.length >= MAX_WORD_PARAGRAPHS) {
        if (!capped) { capped = true; issues.push({ code: "too-many-paragraphs", section: sectionIndex }); }
        return null;
      }
      const made: WordParagraph = { sectionIndex, style: paragraph.style, direction: paragraphDirection(paragraph.runs), ...(paragraph.startsSection ? { startsSection: true as const } : {}), ...(paragraph.list ? { list: paragraph.list } : {}), runs: paragraph.runs };
      paragraphs.push(made);
      return made;
    };
    add({ style: "Heading1", startsSection: true, runs: textRuns(section.title, {}) });

    section.blocks.forEach((block: WordPrintableBlock, blockIndex: number) => {
      const problem = (code: WordMappingIssueCode, node?: WordMappingIssue["node"]) => { issues.push({ code, section: sectionIndex, block: blockIndex, ...(node ? { node } : {}) }); };
      if (!block || typeof block !== "object") { problem("invalid-block"); return; }
      if (typeof block.text === "string") {
        // Plain text: blank lines split paragraphs, single newlines become line breaks.
        for (const chunk of block.text.trim().split(/\n\s*\n/u).filter(Boolean)) {
          const runs: WordRun[] = [];
          chunk.split("\n").forEach((line: string, i: number) => { if (i) runs.push({ break: true }); for (const run of textRuns(line, {})) pushRun(runs, run); });
          add({ style: "Normal", runs });
        }
        return;
      }
      if (!block.rich || typeof block.rich !== "object") { problem("invalid-block"); return; }

      // Inline content of one paragraph-like node.
      const inline = (nodes: readonly WordRichNode[] | undefined, depth: number): WordRun[] | null => {
        const runs: WordRun[] = [];
        for (const child of Array.isArray(nodes) ? nodes : []) {
          if (!child || typeof child !== "object") continue;
          if (child.type === "hardBreak") { runs.push({ break: true }); continue; }
          if (child.type === "text" && typeof child.text === "string") {
            const seen = new Set<string>();
            for (const mark of Array.isArray(child.marks) ? child.marks : []) {
              const key = mark && typeof mark.type === "string" && Object.hasOwn(MARKS, mark.type) ? MARKS[mark.type as keyof typeof MARKS] : null;
              if (key) seen.add(key); else droppedMarks++;
            }
            // Fixed key order, so the output never depends on the order marks were applied.
            const format: WordFormat = {};
            if (seen.has("bold")) format.bold = true;
            if (seen.has("italic")) format.italic = true;
            if (seen.has("underline")) format.underline = true;
            for (const run of textRuns(child.text, format)) pushRun(runs, run);
            continue;
          }
          if (child.type === "image" || child.type === "pageReference") { problem("unsupported-node", child.type); return null; }
          if (depth >= MAX_WORD_NESTING) { problem("too-deep"); return null; }
          // Any other inline wrapper contributes only its text content.
          const nested = inline(child.content, depth + 1);
          if (!nested) return null;
          for (const run of nested) pushRun(runs, run);
        }
        return runs;
      };

      // The list item being walked; its first paragraph takes the marker.
      type Item = { marked: boolean };
      const addIn = (style: WordParagraphStyle, list: WordList | undefined, item: Item | undefined, runs: WordRun[]) => {
        add({ style, ...(list ? { list: item?.marked ? { ...list, continued: true as const } : list } : {}), runs });
        if (item) item.marked = true;
      };
      const walk = (node: WordRichNode, depth: number, style: WordParagraphStyle, list: WordList | undefined, item?: Item): void => {
        if (!node || typeof node !== "object" || capped) return;
        if (depth > MAX_WORD_NESTING) { problem("too-deep"); return; }
        if (node.type === "image" || node.type === "pageReference") { problem("unsupported-node", node.type); return; }
        const content = Array.isArray(node.content) ? node.content : [];
        switch (node.type) {
          case "heading": { const runs = inline(content, depth); if (runs) add({ style: "Heading2", runs }); return; }
          case "paragraph": { const runs = inline(content, depth); if (runs) addIn(style, list, item, runs); return; }
          case "blockquote": for (const child of content) walk(child, depth + 1, "Quote", list, item); return;
          case "bulletList": case "orderedList": {
            const level = list ? Math.min(list.level + 1, MAX_LIST_LEVEL) : 0;
            const ordered = node.type === "orderedList";
            const start = Number(node.attrs?.start);
            const format = node.attrs?.listStyle === "lower-alpha" ? "lowerLetter" : node.attrs?.listStyle === "upper-alpha" ? "upperLetter" : "decimal";
            const here: WordList = ordered
              ? { id: ++listCount, kind: "number", level, ...(Number.isInteger(start) && start > 0 && start < 10000 ? { start } : {}), format }
              : { id: ++listCount, kind: "bullet", level };
            for (const child of content) walk(child, depth + 1, style, here);
            return;
          }
          case "listItem": { const own = { marked: false }; for (const child of content) walk(child, depth + 1, style, list, own); return; }
          default: {
            // A text or inline node at block level, or an unknown wrapper: map what it contains.
            if (node.type === "text" || node.type === "hardBreak") { const runs = inline([node], depth); if (runs) addIn(style, list, item, runs); return; }
            if (node.type === "doc") { for (const child of content) walk(child, depth + 1, style, list, item); return; }
            problem("unsupported-node", "other");
          }
        }
      };
      walk(block.rich, 0, "Normal", undefined);
    });
  });
  return { paragraphs, issues, droppedMarks };
}
