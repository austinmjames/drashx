import { exportCreditLabel } from "./export-credits";
import { footnoteNode, readFootnoteBody } from "./manuscript-footnotes";
import { parseArticleReference } from "./article-reference";
import type { ExportData, PrintIntro } from "./project-export-data";
import type { ExportOptions } from "./project-export-options";

export type PrintBlock = { html: string; notes: string[]; verse?: string; lead?: string };
export type PrintSection = { title: string; folio: "none" | "roman" | "arabic"; startOnRecto: boolean; chapter?: number; blocks: PrintBlock[] };

const markTags = {bold:"strong",italic:"em",underline:"u"} as const;
const tags = { paragraph: "p", blockquote: "blockquote", bulletList: "ul", orderedList: "ol", listItem: "li" } as const;
type RichNode = { type?: string; text?: string; attrs?: Record<string, unknown>; marks?: {type: string}[]; content?: RichNode[] };

export function escapePrint(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function isolatedText(text: string): string {
  return text.split(/([\u0590-\u05ff\ufb1d-\ufb4f]+(?:[ \u05be]+[\u0590-\u05ff\ufb1d-\ufb4f]+)*|[\u0370-\u03ff\u1f00-\u1fff]+(?: +[\u0370-\u03ff\u1f00-\u1fff]+)*)/u).map((part, i) => {
    if (i % 2 === 0) return escapePrint(part);
    if (/^[\u0590-\u05ff\ufb1d-\ufb4f]/u.test(part)) return `<bdi lang="he" dir="rtl">${escapePrint(part)}</bdi>`;
    return `<bdi lang="grc" dir="ltr">${escapePrint(part)}</bdi>`;
  }).join("");
}

type Note = { sort_order: number; body: string };
function formatter(footnotes: Note[], notes: string[]) {
  return (value: string) => value.split(/(\{\{fn:\d+\}\})/u).map((part, i) => {
    if (i % 2 === 0) return isolatedText(part);
    const byOrder = footnotes.find(n => n.sort_order === Number(part.slice(5,-2)));
    if (!byOrder) return escapePrint(part);
    const newIndex = notes.push(isolatedText(byOrder.body)) - 1;
    return `<sup data-note="${newIndex}"></sup>`;
  }).join("");
}

function richHtml(node: RichNode, text: (value: string) => string, notes: string[], depth = 0): string {
  if (!node || typeof node !== "object" || depth > 40) return "";
  if (node.type === "pageReference") throw new Error("A book page reference needs to be resolved before exporting.");
  if (node.type === "image") throw new Error("A selected book page contains an image. Image export is not supported yet.");
  if (node.type === "articleReference") return escapePrint(parseArticleReference(node.attrs)?.label ?? "Article reference");
  if (node.type === footnoteNode) {
    const body = readFootnoteBody(node.attrs?.body);
    if (!body) return "";
    const index = notes.push(isolatedText(body)) - 1;
    return `<sup data-note="${index}"></sup>`;
  }
  if (node.type === "hardBreak") return "<br>";
  if (node.type === "text" && typeof node.text === "string") {
    let content = text(node.text);
    for (const mark of node.marks ?? []) {
      const tag = Object.hasOwn(markTags, mark.type) ? markTags[mark.type as keyof typeof markTags] : undefined;
      if (tag) content = `<${tag}>${content}</${tag}>`;
    }
    return content;
  }
  const children = (Array.isArray(node.content) ? node.content : []).map(child => richHtml(child, text, notes, depth + 1)).join("");
  const tag = node.type === "heading" ? "h3" : node.type && Object.hasOwn(tags, node.type) ? tags[node.type as keyof typeof tags] : undefined;
  const orderedStyle = node.attrs?.listStyle === "lower-alpha" ? "a" : node.attrs?.listStyle === "upper-alpha" ? "A" : "1";
  const start = Number(node.attrs?.start);
  const ordered = tag === "ol" ? ` type="${orderedStyle}" start="${Number.isInteger(start) && start > 0 && start < 10000 ? start : 1}"` : "";
  return tag ? `<${tag}${ordered}>${children}</${tag}>` : children;
}

function prose(body: string, doc: unknown, footnotes: Note[] = []): PrintBlock[] {
  if (doc && typeof doc === "object" && (doc as RichNode).type === "doc" && Array.isArray((doc as RichNode).content)) {
    return (doc as RichNode).content!.map(node => {
      const notes: string[] = [];
      return {html: richHtml(node, formatter(footnotes, notes), notes), notes};
    }).filter(block => block.html);
  }
  return body.trim().split(/\n\s*\n/u).filter(Boolean).map(paragraph => {
    const notes: string[] = [];
    return { html: `<p>${formatter(footnotes, notes)(paragraph).replaceAll("\n","<br>")}</p>`, notes };
  });
}

function introduction(intro: PrintIntro, fallback: string): PrintBlock[] {
  const blocks = prose(intro.body, intro.body_doc);
  return intro.hide_title ? blocks : [{html: `<h3>${isolatedText(intro.title || fallback)}</h3>`,notes:[]}, ...blocks];
}

function articleGroup(title: string, articles: PrintIntro[], fallback: string, standalone: boolean): PrintBlock[] {
  const blocks = articles.flatMap(article => introduction(article, fallback));
  if (!blocks.length) return [];
  const tag = standalone ? "h1" : "h2";
  const heading = `<${tag} class="article-section-title">${isolatedText(title)}</${tag}>`;
  const [first, ...rest] = blocks;
  return [{...first, lead: heading}, ...rest];
}

export function sectionsForPrint(data: ExportData, options: ExportOptions): PrintSection[] {
  const f = options.fields;
  const front = data.matter.filter(p => p.section === "front");
  const back = data.matter.filter(p => p.section === "back");
  const matter = (p: ExportData["matter"][number]): PrintSection => ({
    title:p.title, folio:p.section === "front" ? "roman" : "arabic", startOnRecto:p.start_on_recto,
    blocks:[{html:`<h1>${isolatedText(p.title)}</h1>`,notes:[]},...prose("",p.content,p.project_page_footnotes)],
  });
  const title = front.find(p => p.kind === "title" || p.kind === "title_page");
  const copyright = front.find(p => p.kind === "copyright");
  const sources = new Set(data.chapters.map(chapter => chapter.book.language));
  const sourceCredits = [
    options.original && sources.has("he") && "Hebrew text: Open Scriptures Hebrew Bible, CC BY 4.0 (creativecommons.org/licenses/by/4.0; github.com/openscriptures/morphhb). The reading text joins prefixed morphemes and uses qere where marked.",
    options.original && sources.has("grc") && "Greek text: SBL Greek New Testament, copyright 2010 Society of Biblical Literature and Logos Bible Software, CC BY 4.0 (creativecommons.org/licenses/by/4.0; github.com/LogosBible/SBLGNT).",
    options.translation && sources.has("he") && "Base English for the Hebrew Bible: JPS 1917, public domain.",
    options.translation && sources.has("grc") && "Base English for the New Testament: World English Bible, public domain.",
  ].filter((credit): credit is string => Boolean(credit)).map(credit => ({ html: `<p>${escapePrint(credit)}</p>`, notes: [] }));
  const contributed = options.credits?.map(credit => `${exportCreditLabel(credit)}: ${credit.name}`);
  const titleText = f.title || data.title;
  const titleMain = (lines: string[]): PrintBlock => ({
    html: `<div class="title-page"><h1>${isolatedText(titleText)}</h1>${lines.filter(Boolean).map(line => `<p>${isolatedText(line)}</p>`).join("")}</div>`, notes:[],
  });
  const titleLine = (text: string): PrintBlock => ({
    html: `<p style="text-align:center;overflow-wrap:anywhere">${isolatedText(text)}</p>`, notes:[],
  });
  const sections: PrintSection[] = [
    title ? {...matter(title), folio:"none", startOnRecto:true, blocks:[...matter(title).blocks,
      ...(contributed ?? []).map(credit => ({html:`<p>${isolatedText(credit)}</p>`,notes:[]}))]} : {
      title:titleText, folio:"none", startOnRecto:true,
      blocks: contributed
        ? [titleMain([f.subtitle]), ...[...contributed,f.edition,f.year].filter(Boolean).map(titleLine)]
        : [titleMain([f.subtitle,f.author,f.translator && `Translated by ${f.translator}`,f.edition,f.publisher,f.year])],
    },
    copyright ? {...matter(copyright), folio:"none", startOnRecto:false, blocks:[...matter(copyright).blocks,...sourceCredits]} : {
      title:"Copyright", folio:"none", startOnRecto:false,
      blocks:[{html:`<h1>Copyright</h1>${[[f.year,f.copyrightHolder].filter(Boolean).join(" "),f.isbn && `ISBN ${f.isbn}`,f.rights].filter(Boolean).map(t=>`<p>${isolatedText(t)}</p>`).join("")}`,notes:[]},...sourceCredits],
    },
    ...front.filter(p=>p !== title && p !== copyright).map(matter),
  ];
  if (options.commentary) {
    const projectArticles = data.projectIntros ?? (data.projectIntro ? [data.projectIntro] : []);
    const title = "Project introduction";
    const blocks = articleGroup(title, projectArticles, "Introduction", true);
    if (blocks.length) sections.push({title, folio:"roman", startOnRecto:true, blocks});
  }
  const seenNotes = new Set<number>();
  for (const chapter of data.chapters) {
    const language = chapter.book.language === "he" ? "he" : "grc";
    const direction = language === "he" ? "rtl" : "ltr";
    const blocks: PrintBlock[] = [{html:`<h1>${escapePrint(chapter.book.title)} ${chapter.number}</h1>`,notes:[]}];
    let hasStandaloneArticles = false;

    if (options.commentary) {
      const groups = [
        {title:chapter.book.title, articles:chapter.bookIntros ?? (chapter.bookIntro ? [chapter.bookIntro] : []), fallback:"Book introduction"},
        ...(chapter.parshahArticleGroups ?? []).map(group => ({...group, fallback:"Parshah introduction"})),
        {title:`Chapter ${chapter.number}`, articles:chapter.chapterIntros ?? (chapter.chapterIntro ? [chapter.chapterIntro] : []), fallback:"Chapter introduction"},
      ];
      const separate = options.articlePlacement === "separate";
      for (const group of groups) {
        const articles = articleGroup(group.title, group.articles, group.fallback, separate);
        if (!articles.length) continue;
        if (separate) {
          sections.push({title:group.title, folio:"arabic", startOnRecto:false, blocks:articles});
          hasStandaloneArticles = true;
        } else {
          blocks.push(...articles);
        }
      }
    }
    for (const verse of chapter.verses) {
      const notes: string[] = [];
      const texts = [
        options.original && verse.original ? `<p class="original" lang="${language}" dir="${direction}">${escapePrint(verse.original)}</p>` : "",
        options.translation && verse.translation ? `<p>${formatter(verse.footnotes, notes)(verse.translation)}</p>` : "",
      ].filter(Boolean);
      if (texts.length) blocks.push({html:`<div class="verse"><span class="verse-number">${escapePrint(verse.label)}</span><div class="${options.verseColumns === 2 && texts.length === 2 ? 'parallel' : 'scripture'}">${texts.join("")}</div></div>`,notes,verse:verse.label});
      if (!options.commentary || !verse.notes.length) continue;
      const label = `${seenNotes.has(chapter.book.id) ? "" : chapter.book.title + " "}${verse.reference ?? `${chapter.number}:${verse.label}`}`;
      seenNotes.add(chapter.book.id);
      blocks.push({html:`<h4 class="reference">${escapePrint(label)}</h4>`,notes:[],verse:verse.label});
      for (const note of verse.notes) {
        const parts = prose(note.body, note.body_doc, note.commentary_footnotes ?? []);
        const label = note.lemma || note.title;
        const prefix = label ? `<strong>${isolatedText(label)}</strong>` : note.kind === "note" ? "□" : "";
        for (const [index, part] of parts.entries()) {
          blocks.push({...part,verse:verse.label,html:`<div class="commentary${note.kind === "sidenote" ? " sidenote" : ""}">${index === 0 && prefix ? `<span>${prefix}</span>` : ""}${part.html}</div>`});
        }
      }
    }
    // An articles-only chapter does not need an empty scripture page.
    if (blocks.length > 1 || !hasStandaloneArticles) {
      sections.push({title:chapter.book.title, folio:"arabic",startOnRecto:false,chapter:chapter.number,blocks});
    }
  }
  return [...sections,...back.map(matter)];
}
