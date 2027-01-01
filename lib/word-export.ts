// Microsoft Word export (#193). Takes the same authorized print sections as the PDF, so replies,
// author ids and unselected content cannot reach the file. Footnotes are real Word footnotes.
import sharp from "sharp";
import { locateMarks } from "./ebook-locators";
import { paragraphStyle, wordParagraphStyle } from "./export-paragraph-styles";
import { hardcoverPreset } from "./print";
import type { ParagraphKind } from "./paragraph-style-presets";
import { parseMarkup, type MarkupElement, type MarkupNode } from "./print-markup";
import type { PrintBlock, PrintSection } from "./project-export-content";
import type { ExportOptions } from "./project-export-options";
import { WORD_NAMESPACE, writeWordDocumentXml, type WordListInstance } from "./word-document-xml";
import { paragraphDirection, pushRun, textRuns, type WordFormat, type WordList, type WordParagraph, type WordParagraphStyle, type WordRun } from "./word-run-mapping";
import { writeZip } from "./zip-writer";

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const OFFICE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const xml = (text: string) => text.replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, "").replace(/[&<>"]/gu, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const LETTERS: Record<string, "lowerLetter" | "upperLetter"> = { a: "lowerLetter", A: "upperLetter" };
const EMU_PER_INCH = 914_400;

export async function composeProjectWord(sections: readonly PrintSection[], options: Pick<ExportOptions, "trim" | "margins" | "fields" | "paragraphStyles">, title: string): Promise<Buffer> {
  const paragraphs: WordParagraph[] = [];
  const footnotes: WordRun[][] = [];
  const pictures: { id: number; png: Buffer }[] = [];
  const page = hardcoverPreset(options.trim, options.margins, 300);
  const textWidth = page.widthIn - page.outsideIn - page.gutterIn;
  const located = locateMarks(sections);
  let listId = 0, tableId = 0;
  let indented = false;
  let base: WordFormat = {}, cell: WordParagraph["cell"];

  const inline = (nodes: readonly MarkupNode[], notes: readonly string[], format: WordFormat = base): WordRun[] => {
    const runs: WordRun[] = [];
    for (const node of nodes) {
      if (typeof node === "string") { for (const run of textRuns(node, format)) pushRun(runs, run); continue; }
      if (node.tag === "br") { runs.push({ break: true }); continue; }
      if (node.tag === "sup" && node.attrs["data-note"] !== undefined) {
        const note = notes[Number(node.attrs["data-note"])];
        if (note !== undefined) runs.push({ note: footnotes.push(inline(parseMarkup(note), [], {})) });
        continue;
      }
      if (node.tag === "bdi" && node.attrs.lang === "he" && node.children.every(child => typeof child === "string")) {
        // One right-to-left run, so the comma in "כהן, דוד" stays between the names.
        const text = node.children.join("");
        if (text) pushRun(runs, { text, ...format, rtl: true, lang: "he" });
        continue;
      }
      const pages = node.attrs["data-pages"];
      if (pages !== undefined) {
        // Contents entries already are the section name; index entries list where they occur.
        const places = pages.startsWith("toc:") ? "" : (located.get(pages) ?? []).map(place => place.label).join("; ");
        if (places) for (const run of textRuns(`: ${places}`, format)) pushRun(runs, run);
        continue;
      }
      const next: WordFormat = { ...format, ...(/^(strong|b)$/u.test(node.tag) ? { bold: true as const } : {}), ...(/^(em|i)$/u.test(node.tag) ? { italic: true as const } : {}), ...(node.tag === "u" ? { underline: true as const } : {}) };
      for (const run of inline(node.children, notes, next)) pushRun(runs, run);
    }
    return runs;
  };

  for (const [sectionIndex, section] of sections.entries()) {
    let opened = false;
    const add = (style: WordParagraphStyle, runs: WordRun[], list?: WordList) => {
      if (!runs.length && !cell) return;
      paragraphs.push({ sectionIndex, style, direction: paragraphDirection(runs), ...(opened ? {} : { startsSection: true as const }), ...(list ? { list } : {}), ...(cell ? { cell } : {}), ...(indented ? { indented: true as const } : {}), runs });
      opened = true;
    };
    const walk = async (nodes: readonly MarkupNode[], notes: readonly string[], style: WordParagraphStyle, list?: WordList, item?: { marked: boolean }, lead: WordRun[] = []): Promise<WordRun[]> => {
      // Loose inline content between blocks becomes a paragraph of its own.
      let loose: MarkupNode[] = [];
      const place = (runs: WordRun[], as = style) => {
        const all: WordRun[] = [];
        for (const run of [...lead, ...runs]) pushRun(all, run);
        lead = [];
        add(as, all, list && item?.marked ? { ...list, continued: true } : list);
        if (item) item.marked = true;
      };
      const flush = () => { const runs = inline(loose, notes); loose = []; if (runs.some(run => !("text" in run) || run.text.trim())) place(runs); };
      for (const node of nodes) {
        if (typeof node === "string" || /^(strong|em|u|b|i|bdi|sup|br|small)$/u.test(node.tag)) { loose.push(node); continue; }
        if (node.tag === "span") {
          // A verse number or a note's heading word starts the paragraph that follows it.
          const verse = node.attrs.class === "verse-number";
          const runs = inline(node.children, notes, verse ? { bold: true } : {});
          if (runs.length) lead = [...lead, ...runs, { text: " " }];
          continue;
        }
        flush();
        switch (node.tag) {
          case "h1": place(inline(node.children, notes), "Heading1"); break;
          case "h2": case "h3": case "h4": place(inline(node.children, notes), "Heading2"); break;
          case "p": indented = Boolean(node.attrs.class?.split(" ").includes("depth-2")); place(inline(node.children, notes), style === "Normal" && node.attrs.class === "prose" ? "BodyText" : style === "Normal" && node.attrs.class === "source" ? "Bibliography" : style); indented = false; break;
          case "blockquote": lead = await walk(node.children, notes, node.attrs.class?.split(" ").includes("inline-passage")?"ScriptureQuote":"Quote", list, item, lead); break;
          case "ul": case "ol": {
            const start = Number(node.attrs.start), level = Math.min(list ? list.level + 1 : 0, 8);
            const here: WordList = node.tag === "ul" ? { id: ++listId, kind: "bullet", level }
              : { id: ++listId, kind: "number", level, ...(start > 0 ? { start } : {}), format: LETTERS[node.attrs.type] ?? "decimal" };
            for (const child of node.children) if (typeof child !== "string" && child.tag === "li") await walk(child.children, notes, style, here, { marked: false });
            break;
          }
          case "table": {
            const rows = node.children.flatMap(group => typeof group === "string" ? [] : group.children.filter(row => typeof row !== "string"));
            const table = ++tableId, rtl = node.attrs.dir === "rtl", columns = rows[0]?.children.length ?? 0;
            for (const [row, { children }] of rows.entries()) for (const [column, own] of children.entries()) {
              if (typeof own === "string") continue;
              const heading = own.tag === "th", before = paragraphs.length;
              cell = { table, row, column, columns, heading, rtl };
              base = heading ? { bold: true } : {};
              await walk(own.children, notes, "Normal");
              if (paragraphs.length === before) add("Normal", []);
            }
            cell = undefined; base = {};
            break;
          }
          case "svg": await picture(node); break;
          default: lead = await walk(node.children, notes, style, list, item, lead);
        }
      }
      flush();
      return lead;
    };
    const picture = async (node: MarkupElement) => {
      const rendered = await sharp(Buffer.from(svgText(node)), { density: 144 }).resize({ width: 1600, withoutEnlargement: false }).png().toBuffer({ resolveWithObject: true });
      const id = pictures.length + 1;
      pictures.push({ id, png: rendered.data });
      const width = Math.min(textWidth, (Number(node.attrs["data-height-in"]) || 5) * rendered.info.width / rendered.info.height);
      add("Normal", [{ image: { id, widthEmu: width * EMU_PER_INCH, heightEmu: width * rendered.info.height / rendered.info.width * EMU_PER_INCH, alt: node.attrs["aria-label"] ?? "Map" } }]);
    };
    const block = async (value: PrintBlock) => {
      const rest = await walk(parseMarkup((value.lead ?? "") + value.html), value.notes, "Normal");
      if (rest.some(run => "text" in run && run.text.trim())) add("Normal", rest);
    };
    for (const value of section.blocks) await block(value);
  }

  const { xml: body, lists } = writeWordDocumentXml(paragraphs);
  const twips = (inches: number) => Math.round(inches * 1440);
  const section = `<w:sectPr><w:footerReference xmlns:r="${OFFICE}" w:type="default" r:id="rFooter"/><w:pgSz w:w="${twips(page.widthIn)}" w:h="${twips(page.heightIn)}"/><w:pgMar w:top="${twips(page.topIn)}" w:right="${twips(page.outsideIn)}" w:bottom="${twips(page.bottomIn)}" w:left="${twips(page.outsideIn)}" w:header="360" w:footer="360" w:gutter="${twips(page.gutterIn - page.outsideIn)}"/><w:titlePg/></w:sectPr>`;
  const notesXml = footnotes.map((runs, i) => {
    const note = writeWordDocumentXml([{ sectionIndex: 0, style: "Normal", direction: paragraphDirection(runs), runs }]).xml;
    const paragraph = /<w:body>([\s\S]*)<\/w:body>/u.exec(note)![1].replace(/^<w:p>(<w:pPr>)?/u, (_, props) => `<w:p><w:pPr><w:pStyle w:val="FootnoteText"/>${props ? "" : "</w:pPr>"}`);
    return `<w:footnote w:id="${i + 1}">${paragraph.replace("</w:pPr>", `</w:pPr><w:r><w:rPr><w:rStyle w:val="FootnoteReference"/></w:rPr><w:footnoteRef/></w:r><w:r><w:t xml:space="preserve"> </w:t></w:r>`)}</w:footnote>`;
  }).join("");
  const relation = (id: string, type: string, target: string) => `<Relationship Id="${id}" Type="${OFFICE}/${type}" Target="${target}"/>`;
  const relationships = (rows: string) => `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rows}</Relationships>`;
  const part = (name: string, type: string) => `<Override PartName="/word/${name}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${type}+xml"/>`;
  return writeZip([
    { path: "[Content_Types].xml", data: `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>${part("document", "document.main")}${part("styles", "styles")}${part("numbering", "numbering")}${part("footnotes", "footnotes")}${part("settings", "settings")}${part("footer1", "footer")}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>` },
    { path: "_rels/.rels", data: relationships(`${relation("rId1", "officeDocument", "word/document.xml")}<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>`) },
    { path: "docProps/core.xml", data: `${HEAD}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xml(options.fields.title || title)}</dc:title><dc:creator>${xml(options.fields.author)}</dc:creator></cp:coreProperties>` },
    { path: "word/document.xml", data: body.replace("</w:body>", `${section}</w:body>`) },
    { path: "word/_rels/document.xml.rels", data: relationships(["styles", "numbering", "footnotes", "settings"].map(name => relation(`r_${name}`, name, `${name}.xml`)).join("") + relation("rFooter", "footer", "footer1.xml") + pictures.map(p => relation(`rImage${p.id}`, "image", `media/image${p.id}.png`)).join("")) },
    { path: "word/styles.xml", data: stylesXml(options.paragraphStyles) },
    { path: "word/numbering.xml", data: numberingXml(lists) },
    { path: "word/footnotes.xml", data: `${HEAD}<w:footnotes xmlns:w="${WORD_NAMESPACE}"><w:footnote w:type="separator" w:id="-1"><w:p><w:r><w:separator/></w:r></w:p></w:footnote><w:footnote w:type="continuationSeparator" w:id="0"><w:p><w:r><w:continuationSeparator/></w:r></w:p></w:footnote>${notesXml}</w:footnotes>` },
    { path: "word/settings.xml", data: `${HEAD}<w:settings xmlns:w="${WORD_NAMESPACE}"><w:mirrorMargins/><w:footnotePr><w:footnote w:id="-1"/><w:footnote w:id="0"/></w:footnotePr></w:settings>` },
    { path: "word/footer1.xml", data: `${HEAD}<w:ftr xmlns:w="${WORD_NAMESPACE}"><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:fldSimple w:instr=" PAGE "><w:r><w:t>1</w:t></w:r></w:fldSimple></w:p></w:ftr>` },
    ...pictures.map(p => ({ path: `word/media/image${p.id}.png`, data: p.png, store: true })),
  ]);
}

export function svgText(node: MarkupNode): string {
  if (typeof node === "string") return xml(node);
  const attrs = Object.entries(node.attrs).map(([key, value]) => ` ${key}="${xml(value)}"`).join("");
  return `<${node.tag}${attrs}>${node.children.map(svgText).join("")}</${node.tag}>`;
}

function numberingXml(lists: readonly WordListInstance[]): string {
  const abstract = lists.map(list => `<w:abstractNum w:abstractNumId="${list.numId}"><w:lvl w:ilvl="${list.level}"><w:start w:val="${list.start ?? 1}"/><w:numFmt w:val="${list.kind === "bullet" ? "bullet" : list.format ?? "decimal"}"/><w:lvlText w:val="${list.kind === "bullet" ? "\u2022" : `%${list.level + 1}.`}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${720 * (list.level + 1)}" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum>`).join("");
  return `${HEAD}<w:numbering xmlns:w="${WORD_NAMESPACE}">${abstract}${lists.map(list => `<w:num w:numId="${list.numId}"><w:abstractNumId w:val="${list.numId}"/></w:num>`).join("")}</w:numbering>`;
}

const style = (id: string, name: string, paragraph: string, run: string, extra = "") => `<w:style w:type="paragraph"${id === "Normal" ? ' w:default="1"' : ""} w:styleId="${id}"><w:name w:val="${name}"/>${id === "Normal" ? "" : '<w:basedOn w:val="Normal"/>'}${extra}<w:qFormat/><w:pPr>${paragraph}</w:pPr><w:rPr>${run}</w:rPr></w:style>`;
const size = (halfPoints: number) => `<w:sz w:val="${halfPoints}"/><w:szCs w:val="${halfPoints}"/>`;
/** A changed kind replaces its look; the rest keep the standard one. Heading 2 stays in the navigation pane. */
function stylesXml(chosen: ExportOptions["paragraphStyles"]): string {
  const changed = (kind: ParagraphKind) => chosen?.some(item => item.kind === kind) ? wordParagraphStyle(paragraphStyle(chosen, kind)) : null;
  const heading = changed("heading"), body = changed("body"), quote = changed("quote");
  return `${HEAD}<w:styles xmlns:w="${WORD_NAMESPACE}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" w:eastAsia="Times New Roman"/>${size(21)}<w:lang w:val="en-US" w:bidi="he-IL"/></w:rPr></w:rPrDefault></w:docDefaults>${
  style("Normal", "Normal", '<w:spacing w:after="100" w:line="290" w:lineRule="auto"/>', "")}${
  style("Heading1", "heading 1", '<w:keepNext/><w:spacing w:before="120" w:after="240"/><w:outlineLvl w:val="0"/>', `<w:b/><w:bCs/>${size(40)}`)}${
  heading ? style("Heading2", "heading 2", `<w:keepNext/>${heading.paragraph}<w:outlineLvl w:val="1"/>`, heading.run) : style("Heading2", "heading 2", '<w:keepNext/><w:spacing w:before="160" w:after="80"/><w:outlineLvl w:val="1"/>', `<w:b/><w:bCs/>${size(24)}`)}${
  style("BodyText", "Body Text", body?.paragraph ?? "", body?.run ?? "")}${
  style("Bibliography", "Bibliography", '<w:ind w:left="360" w:hanging="360"/>', "")}${
  style("Quote", "Quote", quote?.paragraph ?? '<w:ind w:left="480" w:right="480"/>', quote?.run ?? "")}${
  style("ScriptureQuote", "Scripture quotation", '<w:pBdr><w:top w:val="single" w:sz="6" w:space="5" w:color="222222"/><w:bottom w:val="single" w:sz="6" w:space="5" w:color="222222"/></w:pBdr><w:spacing w:after="80" w:line="320" w:lineRule="auto"/>',size(24))}${
  style("FootnoteText", "footnote text", '<w:spacing w:after="0" w:line="240" w:lineRule="auto"/>', size(17))}<w:style w:type="character" w:styleId="FootnoteReference"><w:name w:val="footnote reference"/><w:rPr><w:vertAlign w:val="superscript"/></w:rPr></w:style></w:styles>`;
}
