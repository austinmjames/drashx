// EPUB 3 export (#195). Same authorized print sections as the PDF, one XHTML file per section,
// with navigation, linked footnotes and linked contents and index rows.
import { createHash } from "node:crypto";
import { locateMarks, sectionLabel } from "./ebook-locators";
import { paragraphStyleCss } from "./export-paragraph-styles";
import { planEpubPackage } from "./epub-package-paths";
import { parseMarkup, type MarkupNode } from "./print-markup";
import { researchPrintCss } from "./project-research-print";
import type { PrintSection } from "./project-export-content";
import type { ExportOptions } from "./project-export-options";
import { collectTocEntries } from "./toc-entries";
import { writeZip } from "./zip-writer";

const VOID = new Set(["br", "hr"]);
const xml = (text: string) => text.replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, "").replace(/[&<>"]/gu, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const page = (title: string, body: string, css: string) => `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en" xml:lang="en"><head><title>${xml(title)}</title><link rel="stylesheet" type="text/css" href="${css}"/></head><body>${body}</body></html>`;

const CSS = `body{line-height:1.5}
h1{font-size:1.6em;line-height:1.25}h2,h3{font-size:1.2em}h4{font-size:1em}
.title-page{text-align:center;margin-top:20%}
.verse{margin:0 0 .6em}.verse-number{font-size:.8em;margin-inline-end:.4em}
.verse p{margin:.1em 0}.original{font-size:1.2em;line-height:1.8}
.sidenote{border:1px solid;padding:.5em}
blockquote{margin:0 1.5em}
.article-table{width:100%;border-collapse:collapse;margin:0 0 1em}
.article-table th,.article-table td{border:1px solid;padding:.3em .4em;vertical-align:top;text-align:start}
.article-table p{margin:0 0 .3em}
.inline-passage{margin:0;padding:.3em 0;font-size:1.12em}
.inline-passage-start{border-top:1px solid;padding-top:.5em;margin-top:.8em}
.inline-passage-end{border-bottom:1px solid;padding-bottom:.5em;margin-bottom:.8em}
.inline-passage-ref{font-size:.9em;font-weight:600;margin:0 0 .3em}
.inline-quote-mark{font-size:2em;line-height:.5;vertical-align:-.15em}
.inline-passage-verse{display:flex;gap:.5em}.inline-passage-verse .scripture{flex:1}
.inline-passage-verse p{margin:.15em 0}
.inline-commentary-reference,.inline-note-range{font-size:.9em;font-weight:600}
.source{padding-inline-start:1.5em;text-indent:-1.5em}.locator{margin:.2em 0}.depth-2{margin-inline-start:1.2em}
.footnotes{border-top:1px solid;margin-top:1.5em;font-size:.85em}
svg{max-width:100%}
${researchPrintCss}
`;

export function composeProjectEpub(sections: readonly PrintSection[], options: Pick<ExportOptions, "fields" | "paragraphStyles">, projectTitle: string, modified = new Date()): Buffer {
  const plan = planEpubPackage(sections.map(section => ({ kind: section.chapter ? "chapter" : "section" })));
  const files = plan.manifest.filter(item => item.sourceIndex !== null);
  const located = locateMarks(sections);
  const name = (index: number) => files[index].href.slice("text/".length);
  const title = (options.fields.title || projectTitle).trim() || "Untitled";
  const svg = new Set<number>();

  const bodies = sections.map((section, sectionIndex) => {
    const notes: string[] = [];
    const render = (nodes: readonly MarkupNode[], own: readonly string[]): string => nodes.map(node => {
      if (typeof node === "string") return xml(node);
      if (node.tag === "sup" && node.attrs["data-note"] !== undefined) {
        const note = own[Number(node.attrs["data-note"])];
        if (note === undefined) return "";
        const n = notes.push(render(parseMarkup(note), []));
        return `<sup><a epub:type="noteref" role="doc-noteref" id="r${n}" href="#n${n}">${n}</a></sup>`;
      }
      const mark = node.attrs["data-pages"];
      if (mark !== undefined) {
        const places = located.get(mark) ?? [];
        return places.length && !mark.startsWith("toc:") ? `: ${places.map(place => `<a href="${name(place.index)}">${xml(place.label)}</a>`).join("; ")}` : "";
      }
      if (node.tag === "svg") svg.add(sectionIndex);
      const attrs = Object.entries(node.attrs).filter(([key]) => !key.startsWith("data-")).map(([key, value]) => ` ${key === "lang" ? `lang="${xml(value)}" xml:lang` : key}="${xml(value)}"`).join("");
      if (VOID.has(node.tag)) return `<${node.tag}${attrs}/>`;
      // The browser allows paragraphs inside the print grid's columns; every tag here is closed.
      const inner = render(node.children, own);
      const toc = node.tag === "p" && node.attrs.class?.startsWith("locator") ? contentsTarget(node.children) : undefined;
      return `<${node.tag}${attrs}>${toc === undefined ? inner : `<a href="${name(toc)}">${inner}</a>`}</${node.tag}>`;
    }).join("");
    const contentsTarget = (nodes: readonly MarkupNode[]) => {
      for (const node of nodes) if (typeof node !== "string" && node.attrs["data-pages"]?.startsWith("toc:")) return located.get(node.attrs["data-pages"])?.[0]?.index;
    };
    const html = section.blocks.map(block => render(parseMarkup((block.lead ?? "") + block.html), block.notes)).join("\n");
    const list = notes.length ? `<section class="footnotes" epub:type="footnotes" role="doc-endnotes" aria-label="Footnotes">${notes.map((note, i) => `<aside epub:type="footnote" role="doc-footnote" id="n${i + 1}"><p><a href="#r${i + 1}">${i + 1}</a> ${note}</p></aside>`).join("")}</section>` : "";
    return page(sectionLabel(section), html + list, "../styles/book.css");
  });

  const entries = collectTocEntries(sections);
  const groups: { entry: typeof entries[number]; children: typeof entries }[] = [];
  for (const entry of entries) {
    if (entry.depth === 1) groups.push({ entry, children: [] });
    else if (groups.at(-1)?.children.at(-1)?.label !== entry.label) groups.at(-1)?.children.push(entry);
  }
  const link = (entry: typeof entries[number]) => `<a href="${files[entry.sectionIndex].href}"><span dir="${entry.direction}">${xml(entry.label)}</span></a>`;
  const nav = page("Contents", `<nav epub:type="toc" role="doc-toc"><h1>Contents</h1><ol>${groups.map(group => `<li>${link(group.entry)}${group.children.length ? `<ol>${group.children.map(child => `<li>${link(child)}</li>`).join("")}</ol>` : ""}</li>`).join("")}</ol></nav>`, "styles/book.css");

  const identifier = options.fields.isbn.replace(/[\s-]/gu, "");
  const id = /^(?:\d{9}[\dXx]|\d{13})$/u.test(identifier) ? `urn:isbn:${identifier}` : `urn:sha256:${createHash("sha256").update(bodies.join("\0")).digest("hex").slice(0, 32)}`;
  const languages = new Set(["en", ...bodies.flatMap(body => [...body.matchAll(/ xml:lang="([a-zA-Z-]+)"/gu)].map(match => match[1]))]);
  const meta = [
    `<dc:identifier id="book-id">${xml(id)}</dc:identifier>`, `<dc:title>${xml(title)}</dc:title>`,
    ...[...languages].filter(code => code !== "und").map(code => `<dc:language>${xml(code)}</dc:language>`),
    options.fields.author && `<dc:creator>${xml(options.fields.author)}</dc:creator>`,
    options.fields.publisher && `<dc:publisher>${xml(options.fields.publisher)}</dc:publisher>`,
    options.fields.rights && `<dc:rights>${xml(options.fields.rights)}</dc:rights>`,
    `<meta property="dcterms:modified">${modified.toISOString().slice(0, 19)}Z</meta>`,
  ].filter(Boolean).join("");
  const manifest = plan.manifest.map(item => {
    const properties = item.id === "nav" ? ' properties="nav"' : item.sourceIndex !== null && svg.has(item.sourceIndex) ? ' properties="svg"' : "";
    return `<item id="${item.id}" href="${item.href}" media-type="${item.mediaType}"${properties}/>`;
  }).join("");
  const opf = `<?xml version="1.0" encoding="UTF-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id" xml:lang="en"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/">${meta}</metadata><manifest>${manifest}</manifest><spine>${files.map(item => `<itemref idref="${item.id}"/>`).join("")}</spine></package>`;

  return writeZip([
    { path: plan.mimetypePath, data: "application/epub+zip", store: true },
    { path: plan.containerPath, data: `<?xml version="1.0" encoding="UTF-8"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="${plan.packagePath}" media-type="application/oebps-package+xml"/></rootfiles></container>` },
    { path: plan.packagePath, data: opf },
    ...plan.manifest.map(item => ({ path: item.path, data: item.id === "nav" ? nav : item.id === "css" ? CSS + paragraphStyleCss(options.paragraphStyles, "em") : bodies[item.sourceIndex!] })),
  ]);
}
