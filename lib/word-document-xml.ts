// Claude (#193): WordprocessingML (ECMA-376, transitional) document body for mapped paragraphs.
// It writes `word/document.xml` text only: no ZIP package, styles part, numbering part, download
// or route. Fields are read by name, so nothing else on a paragraph or run can reach the XML.
//
// `lists` describes the numbering instances that `w:numId` refers to, for the packaging step to
// turn into numbering.xml. Style ids Heading1, Heading2, Quote and BodyText are for its styles.xml.

import type { WordList, WordParagraph, WordRun } from "./word-run-mapping";

export type WordListInstance = { numId: number; kind: WordList["kind"]; level: number; start?: number; format?: WordList["format"] };
export type WordDocumentXml = { xml: string; lists: WordListInstance[]; droppedCharacters: number };

export const WORD_NAMESPACE = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const STYLES = { Heading1: "Heading1", Heading2: "Heading2", Quote: "Quote", ScriptureQuote: "ScriptureQuote", BodyText: "BodyText", Bibliography: "Bibliography", Normal: null } as const;
// Characters XML 1.0 cannot carry at all, even escaped: most controls, lone surrogates, U+FFFE/F.
const ILLEGAL = /[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu;
const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" };
const escapeXml = (value: string) => value.replace(/[&<>"]/g, c => ENTITIES[c]);

const DRAWING = "http://schemas.openxmlformats.org/drawingml/2006";
// `rImage{id}` is the relationship the packager writes for this picture.
function picture({ id, widthEmu, heightEmu, alt }: { id: number; widthEmu: number; heightEmu: number; alt: string }) {
  const size = `cx="${Math.round(widthEmu)}" cy="${Math.round(heightEmu)}"`;
  return `<w:r><w:drawing><wp:inline xmlns:wp="${DRAWING}/wordprocessingDrawing" distT="0" distB="0" distL="0" distR="0"><wp:extent ${size}/><wp:docPr id="${id}" name="Picture ${id}" descr="${escapeXml(alt)}"/><a:graphic xmlns:a="${DRAWING}/main"><a:graphicData uri="${DRAWING}/picture"><pic:pic xmlns:pic="${DRAWING}/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="Picture ${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="rImage${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${size}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
}

const BORDERS = ["top", "left", "bottom", "right", "insideH", "insideV"].map(side => `<w:${side} w:val="single" w:sz="4" w:space="0" w:color="auto"/>`).join("");
/** A real Word table: headings repeat on each page and rows stay whole. The empty paragraph keeps two tables apart. */
function tableXml(paragraphs: readonly WordParagraph[], written: readonly string[]) {
  const { columns, rtl } = paragraphs[0].cell!, share = Math.floor(5000 / columns);
  const rows: { heading: boolean; cells: string[] }[] = [];
  paragraphs.forEach(({ cell }, index) => {
    const row = rows[cell!.row] ??= { heading: cell!.heading, cells: [] };
    row.cells[cell!.column] = (row.cells[cell!.column] ?? "") + written[index];
  });
  // Element order follows CT_TblPr.
  return `<w:tbl><w:tblPr>${rtl ? "<w:bidiVisual/>" : ""}<w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${BORDERS}</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${'<w:gridCol w:w="1000"/>'.repeat(columns)}</w:tblGrid>${
    rows.map(row => `<w:tr><w:trPr><w:cantSplit/>${row.heading ? "<w:tblHeader/>" : ""}</w:trPr>${row.cells.map(cell => `<w:tc><w:tcPr><w:tcW w:w="${share}" w:type="pct"/></w:tcPr>${cell}</w:tc>`).join("")}</w:tr>`).join("")}</w:tbl><w:p/>`;
}

export function writeWordDocumentXml(paragraphs: readonly WordParagraph[]): WordDocumentXml {
  const lists: WordListInstance[] = [];
  const numIds = new Map<number, number>();
  let droppedCharacters = 0;

  const numId = (list: WordList) => {
    let id = numIds.get(list.id);
    if (id === undefined) {
      id = lists.length + 1;
      numIds.set(list.id, id);
      lists.push({ numId: id, kind: list.kind, level: list.level, ...(list.start !== undefined ? { start: list.start } : {}), ...(list.format ? { format: list.format } : {}) });
    }
    return id;
  };

  // Text content of one run: tabs and newlines become their own elements.
  const content = (text: string) => text.replace(ILLEGAL, () => { droppedCharacters++; return ""; })
    .split(/(\t|\r\n|\r|\n)/)
    .map((part, i) => (i % 2 ? (part === "\t" ? "<w:tab/>" : "<w:br/>") : part ? `<w:t xml:space="preserve">${escapeXml(part)}</w:t>` : ""))
    .join("");

  const run = (value: WordRun) => {
    if ("break" in value) return "<w:r><w:br/></w:r>";
    if ("note" in value) return `<w:r><w:rPr><w:rStyle w:val="FootnoteReference"/></w:rPr><w:footnoteReference w:id="${value.note}"/></w:r>`;
    if ("image" in value) return picture(value.image);
    const body = content(value.text);
    if (!body) return "";
    // Element order follows CT_RPr. bCs/iCs apply bold and italic to right-to-left (complex) text.
    const props = [
      value.bold ? "<w:b/><w:bCs/>" : "",
      value.italic ? "<w:i/><w:iCs/>" : "",
      value.underline ? '<w:u w:val="single"/>' : "",
      value.rtl ? "<w:rtl/>" : "",
      value.lang === "he" ? '<w:lang w:bidi="he-IL"/>' : value.lang === "grc" ? '<w:lang w:val="grc"/>' : "",
    ].join("");
    return `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ""}${body}</w:r>`;
  };

  const written = paragraphs.map((paragraph, index) => {
    const style = STYLES[paragraph.style];
    const list = paragraph.list;
    // Element order follows CT_PPr: pStyle, pageBreakBefore, numPr, bidi, ind.
    const props = [
      style ? `<w:pStyle w:val="${style}"/>` : "",
      paragraph.startsSection && index > 0 ? "<w:pageBreakBefore/>" : "",
      list && !list.continued ? `<w:numPr><w:ilvl w:val="${list.level}"/><w:numId w:val="${numId(list)}"/></w:numPr>` : "",
      paragraph.direction === "rtl" ? "<w:bidi/>" : "",
      // A list item's later paragraphs line up with its text, without a marker of their own.
      list?.continued ? `<w:ind w:${paragraph.direction === "rtl" ? "right" : "left"}="${720 * (list.level + 1)}"/>` : paragraph.indented ? `<w:ind w:${paragraph.direction === "rtl" ? "right" : "left"}="360"/>` : "",
    ].join("");
    return `<w:p>${props ? `<w:pPr>${props}</w:pPr>` : ""}${paragraph.runs.map(run).join("")}</w:p>`;
  });
  let body = "";
  for (let at = 0; at < paragraphs.length;) {
    const table = paragraphs[at].cell?.table;
    if (table === undefined) { body += written[at++]; continue; }
    const from = at;
    while (paragraphs[at]?.cell?.table === table) at++;
    body += tableXml(paragraphs.slice(from, at), written.slice(from, at));
  }

  return { xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document xmlns:w="${WORD_NAMESPACE}"><w:body>${body}</w:body></w:document>`, lists, droppedCharacters };
}
