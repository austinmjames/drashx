import { nodeDirection, nodeTableDirection, proseDirection } from "./prose-direction";
import { footnoteRuns } from "./footnote-format";
import { exportCreditLabel } from "./export-credits";
import { footnoteNode, readFootnoteBody } from "./manuscript-footnotes";
import { parseArticleReference } from "./article-reference";
import type { ExportData, PrintIntro, PrintVerse } from "./project-export-data";
import { effectiveVerseLayout, inlineAnnotatedScripture, type ExportOptions } from "./project-export-options";

// `marks` name index entries found in this block; the paginator turns them into page numbers.
export type PrintBlock = { html: string; notes: string[]; verse?: string; lead?: string; marks?: string[]; chapter?: number; breakBefore?: boolean; keepWithNext?: boolean };
export type PrintStudyRow = { verse: PrintBlock; commentary: PrintBlock[] };
export type PrintStudySpreadRow = { left: PrintBlock; right: PrintBlock; commentary: PrintBlock[]; chapter?:number; chapterOpening?:boolean; chapterMark?:string };
export type PrintFacingRow = { left?: PrintBlock; right?: PrintBlock; verse?: string };
export type PrintSection = {
  title: string; folio: "none" | "roman" | "arabic"; startOnRecto: boolean; chapter?: number; blocks: PrintBlock[]; mark?: string;
  /** Which opening page this is, so a credit can name its page instead of guessing by position. */
  opening?: "title" | "copyright";
  tocArticles?: {label: string; mark: string}[];
  inlinePassages?: boolean;
  facing?: { rows: PrintFacingRow[] };
  studyRows?: PrintStudyRow[];
  studyFacing?: { opener: PrintFacingRow; rows: PrintStudySpreadRow[]; flowing?:boolean; originalLanguage?:string; originalDirection?:"rtl"|"ltr" };
};

const markTags = {bold:"strong",italic:"em",underline:"u"} as const;
const tags = { paragraph: "p", blockquote: "blockquote", bulletList: "ul", orderedList: "ol", listItem: "li" } as const;
type RichNode = { type?: string; text?: string; attrs?: Record<string, unknown>; marks?: {type: string}[]; content?: RichNode[] };

export function escapePrint(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

export function isolatedText(text: string): string {
  return text.split(/([\u0590-\u05ff\ufb1d-\ufb4f]+(?:[ \u05be]+[\u0590-\u05ff\ufb1d-\ufb4f]+)*|[\u0370-\u03ff\u1f00-\u1fff]+(?: +[\u0370-\u03ff\u1f00-\u1fff]+)*)/u).map((part, i) => {
    if (i % 2 === 0) return escapePrint(part);
    if (/^[\u0590-\u05ff\ufb1d-\ufb4f]/u.test(part)) return `<bdi lang="he" dir="rtl">${escapePrint(part)}</bdi>`;
    return `<bdi lang="grc" dir="ltr">${escapePrint(part)}</bdi>`;
  }).join("");
}

function footnoteHtml(body: string) {
  return footnoteRuns(body).map(run => {
    const text = isolatedText(run.text).replaceAll("\n","<br>");
    return run.italic ? `<em>${text}</em>` : text;
  }).join("");
}
type Note = { sort_order: number; body: string };
function formatter(footnotes: Note[], notes: string[]) {
  return (value: string) => value.split(/(\{\{fn:\d+\}\})/u).map((part, i) => {
    if (i % 2 === 0) return isolatedText(part);
    const byOrder = footnotes.find(n => n.sort_order === Number(part.slice(5,-2)));
    if (!byOrder) return escapePrint(part);
    const newIndex = notes.push(footnoteHtml(byOrder.body)) - 1;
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
    const index = notes.push(footnoteHtml(body)) - 1;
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
  if (node.type === "table") {
    // Row groups let the paginator repeat the headings and let Word and EPUB readers name them.
    const rows = (Array.isArray(node.content) ? node.content : []).map(row => {
      const cells = Array.isArray(row?.content) ? row.content : [], headings = cells[0]?.type === "tableHeader", tag = headings ? "th" : "td";
      return { headings, html: `<tr>${cells.map(cell => `<${tag}${headings ? ' scope="col"' : ""}>${richHtml({ ...cell, type: "cell" }, text, notes, depth + 2)}</${tag}>`).join("")}</tr>` };
    });
    const head = rows[0]?.headings ? rows.splice(0, 1).map(row => row.html).join("") : "";
    return `<table class="article-table"${nodeTableDirection(node) === "rtl" ? ' dir="rtl"' : ""}>${head ? `<thead>${head}</thead>` : ""}${rows.length ? `<tbody>${rows.map(row => row.html).join("")}</tbody>` : ""}</table>`;
  }
  const children = (Array.isArray(node.content) ? node.content : []).map(child => richHtml(child, text, notes, depth + 1)).join("");
  const tag = node.type === "heading" ? "h3" : node.type && Object.hasOwn(tags, node.type) ? tags[node.type as keyof typeof tags] : undefined;
  const orderedStyle = node.attrs?.listStyle === "lower-alpha" ? "a" : node.attrs?.listStyle === "upper-alpha" ? "A" : "1";
  const start = Number(node.attrs?.start);
  const ordered = tag === "ol" ? ` type="${orderedStyle}" start="${Number.isInteger(start) && start > 0 && start < 10000 ? start : 1}"` : "";
  const side = tag && /^(?:p|h3|ul|ol)$/u.test(tag) && nodeDirection(node) === "rtl" ? ' dir="rtl"' : "";
  return tag ? `<${tag}${ordered}${side}${tag === "p" ? ' class="prose"' : ""}>${children}</${tag}>` : children;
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
    return { html: `<p${proseDirection(paragraph) === "rtl" ? ' dir="rtl"' : ""} class="prose">${formatter(footnotes, notes)(paragraph).replaceAll("\n","<br>")}</p>`, notes };
  });
}

function introduction(intro: PrintIntro, fallback: string): PrintBlock[] {
  const blocks = prose(intro.body, intro.body_doc);
  return intro.hide_title ? blocks : [{html: `<h3>${isolatedText(intro.title || fallback)}</h3>`,notes:[],...(blocks.length&&{keepWithNext:true})}, ...blocks];
}

function articleGroup(title: string, articles: PrintIntro[], fallback: string, standalone: boolean, toc: {label: string; mark: string}[], nextMark: () => string): PrintBlock[] {
  const blocks = articles.flatMap(article => {
    const parts=introduction(article,fallback);
    if(parts.length){
      const mark=nextMark();
      toc.push({label:article.hide_title?fallback:article.title || fallback,mark});
      parts[0]={...parts[0],marks:[...(parts[0].marks??[]),mark]};
    }
    return parts;
  });
  if (!blocks.length) return [];
  const tag = standalone ? "h1" : "h2";
  if (!title) return blocks;
  const heading = `<${tag} class="article-section-title">${isolatedText(title)}</${tag}>`;
  const [first, ...rest] = blocks;
  return [{...first, lead: heading}, ...rest];
}

export function sectionsForPrint(data: ExportData, options: ExportOptions): PrintSection[] {
  const f = options.fields;
  const front = options.front ? data.matter.filter(p => p.section === "front" && p.kind !== "appendix") : [];
  const back = options.back ? data.matter.filter(p => p.section === "back" || p.kind === "appendix") : [];
  const matter = (p: ExportData["matter"][number]): PrintSection => ({
    title:p.title, folio:p.section === "front" && p.kind !== "appendix" ? "roman" : "arabic", startOnRecto:p.start_on_recto,
    blocks:[{html:`<h1>${isolatedText(p.title)}</h1>`,notes:[]},...prose("",p.content,p.project_page_footnotes)],
  });
  const title = front.find(p => p.kind === "title" || p.kind === "title_page");
  const copyright = front.find(p => p.kind === "copyright");
  const sources = new Set(data.chapters.map(chapter => chapter.book.language.toLowerCase()==="hbo"?"he":chapter.book.language.toLowerCase()));
  const sourceCredits = [
    options.original && sources.has("he") && "Hebrew text: Open Scriptures Hebrew Bible, CC BY 4.0 (creativecommons.org/licenses/by/4.0; github.com/openscriptures/morphhb). The reading text joins prefixed morphemes and uses qere where marked.",
    options.original && sources.has("grc") && "Greek text: SBL Greek New Testament, copyright 2010 Society of Biblical Literature and Logos Bible Software, CC BY 4.0 (creativecommons.org/licenses/by/4.0; github.com/LogosBible/SBLGNT).",
    options.translation && data.baseTranslation!=="dxt-2026" && sources.has("he") && "Base English for the Hebrew Bible: JPS 1917, public domain.",
    options.translation && data.baseTranslation!=="dxt-2026" && sources.has("grc") && "Base English for the New Testament: World English Bible, public domain.",
    options.translation && data.baseTranslation==="dxt-2026" && "Base English: DrashX Translation (DXT 2026), public domain. Source edition notes are identified separately.",
  ].filter((credit): credit is string => Boolean(credit)).map(credit => ({ html: `<p>${escapePrint(credit)}</p>`, notes: [] }));
  // Edition metadata supplements, never replaces, the existing original attribution.
  if(options.translation)sourceCredits.push(...(data.namedTranslationCredits??[]).map(credit=>({html:`<p>${isolatedText(credit)}</p>`,notes:[]})));
  const contributed = options.credits?.map(credit => `${exportCreditLabel(credit)}: ${credit.name}`);
  const titleText = f.title || data.title;
  const titleMain = (lines: string[]): PrintBlock => ({
    html: `<div class="title-page"><h1>${isolatedText(titleText)}</h1>${lines.filter(Boolean).map(line => `<p>${isolatedText(line)}</p>`).join("")}</div>`, notes:[],
  });
  const titleLine = (text: string): PrintBlock => ({
    html: `<p style="text-align:center;overflow-wrap:anywhere">${isolatedText(text)}</p>`, notes:[],
  });
  const rights = [[f.year,f.copyrightHolder].filter(Boolean).join(" "),f.isbn && `ISBN ${f.isbn}`,f.rights].filter(Boolean);
  // Optional, additional marketing credit. Never creates a separate sparse
  // page and never replaces any legal or source attributions.
  const colophon:PrintBlock[] = options.drashxColophon ? [{html:'<p style="font-size:0.85em">Typeset with DrashX · <a href="https://drashx.com/" style="color:inherit;text-decoration:underline">drashx.com</a></p>',notes:[]}] : [];
  const titleColophon = !copyright&&!rights.length&&!sourceCredits.length?colophon:[];
  const copyrightColophon=titleColophon.length?[]:colophon;
  const sections: PrintSection[] = [
    title ? {...matter(title), opening:"title" as const, folio:"none", startOnRecto:true, blocks:[...matter(title).blocks,
      ...(contributed ?? []).map(credit => ({html:`<p>${isolatedText(credit)}</p>`,notes:[]})),...titleColophon]} : {
      title:titleText, opening:"title" as const, folio:"none", startOnRecto:true,
      blocks: contributed
        ? [titleMain([f.subtitle]), ...[...contributed,f.edition,f.year].filter(Boolean).map(titleLine),...titleColophon]
        : [titleMain([f.subtitle,f.author,f.translator && `Translated by ${f.translator}`,f.edition,f.publisher,f.year]),...titleColophon],
    },
    // A heading with nothing under it is not a page worth printing.
    ...(copyright ? [{...matter(copyright), opening:"copyright" as const, folio:"none" as const, startOnRecto:false, blocks:[...matter(copyright).blocks,...sourceCredits,...copyrightColophon]}] : rights.length || sourceCredits.length ? [{
      title:"Copyright", opening:"copyright" as const, folio:"none" as const, startOnRecto:false,
      blocks:[{html:`<h1>Copyright</h1>${rights.map(t=>`<p>${isolatedText(t)}</p>`).join("")}`,notes:[]},...sourceCredits,...copyrightColophon],
    }] : []),
    ...front.filter(p=>p !== title && p !== copyright).map(matter),
  ];
  let articleOrdinal=0;
  const nextArticleMark=()=>`article-toc:${++articleOrdinal}`;
  {
    const projectArticles = (data.projectIntros ?? (data.projectIntro ? [data.projectIntro] : [])).filter(article => !article.at_end);
    const title = "Project introduction";
    const tocArticles:NonNullable<PrintSection["tocArticles"]>=[];
    const blocks = articleGroup(title, projectArticles, "Introduction", true,tocArticles,nextArticleMark);
    if (blocks.length) sections.push({title, folio:"roman", startOnRecto:true, blocks,tocArticles});
  }
  const seenNotes = new Set<number>();
  const inlinePassages=inlineAnnotatedScripture(options);
  const layout = effectiveVerseLayout(options);
  const studyFacing=layout==="study-facing";
  const facing = layout === "original-left" || layout === "translation-left" || studyFacing;
  const originalOnLeft = layout === "original-left";
  const verseHtml = (label: string, html: string, parallel = false, cues = "") =>
    `<div class="verse"><span class="verse-number">${escapePrint(label)}${cues}</span><div class="${parallel?"parallel":"scripture"}">${html}</div></div>`;
  for (const chapter of data.chapters) {
    const rawLanguage = chapter.book.language.toLowerCase()==="hbo"?"he":chapter.book.language.toLowerCase();
    const language = /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/.test(rawLanguage) ? rawLanguage : "und";
    const direction = ["he","arc","syr","ar","fa","ur","yi"].includes(language.split("-")[0]) ? "rtl" : "ltr";
    const title = `${escapePrint(chapter.book.title)} ${chapter.number}`;
    const heading: PrintBlock = {html:`<h1>${title}</h1>`,notes:[]};
    const blocks: PrintBlock[] = facing ? [] : [heading];
    const rows: PrintFacingRow[] = [];
    const studyRows: PrintStudySpreadRow[]=[];
    const addFacing = (original?: PrintBlock, english?: PrintBlock, verse?: string) => rows.push(originalOnLeft
      ? {left:original,right:english,verse} : {left:english,right:original,verse});
    const addCommentary = (block:PrintBlock) => {
      // Both physical pages carry the same annotations, so their reading order
      // and page-local footnote numbering stay synchronized.
      if(studyFacing){
        const row=studyRows.at(-1);
        if(row)row.commentary.push(block);
        else blocks.push(block);
      }else if (facing) addFacing(block,block,block.verse);
      else blocks.push(block);
    };
    const separate = options.articlePlacement === "separate";
    let hasStandaloneArticles = false;
    const chapterTocArticles:NonNullable<PrintSection["tocArticles"]>=[];

    {
      const groups = [
        {title:chapter.book.title, articles:chapter.bookIntros ?? (chapter.bookIntro ? [chapter.bookIntro] : []), fallback:"Book introduction"},
        ...(chapter.parshahArticleGroups ?? []).map(group => ({...group, fallback:"Parshah introduction"})),
        {title:`Chapter ${chapter.number}`, articles:chapter.chapterIntros ?? (chapter.chapterIntro ? [chapter.chapterIntro] : []), fallback:"Chapter introduction"},
      ];
      for (const group of groups) {
        const tocArticles:NonNullable<PrintSection["tocArticles"]>=[];
        const articles = articleGroup(group.title, group.articles, group.fallback, separate,tocArticles,nextArticleMark);
        if (!articles.length) continue;
        if (separate) {
          sections.push({title:group.title, folio:"arabic", startOnRecto:false, blocks:articles,tocArticles});
          hasStandaloneArticles = true;
        } else {
          if (facing && !blocks.length) blocks.push(heading);
          blocks.push(...articles);chapterTocArticles.push(...tocArticles);
        }
      }
    }
    const includedNotes=(verse:PrintVerse)=>options.sidenotes?verse.notes:verse.notes.filter(note=>note.kind!=="sidenote");
    const ref=(verse:PrintVerse)=>verse.reference??`${chapter.number}:${verse.label}`;
    const refRange=(first:PrintVerse,last:PrintVerse)=>{
      if(first===last)return ref(first);
      const a=ref(first),b=ref(last),start=/^(\d+):(\d+[a-z]?)$/u.exec(a),end=/^(\d+):(\d+[a-z]?)$/u.exec(b);
      return a+"–"+(start&&end&&start[1]===end[1]?end[2]:b);
    };
    if(inlinePassages){
      const groups:PrintVerse[][]=[];
      for(const verse of chapter.verses){
        if(verse.passageGroup===undefined&&!includedNotes(verse).length)continue;
        const last=groups.at(-1);
        if(last&&verse.passageGroup!==undefined&&last[0].passageGroup===verse.passageGroup)last.push(verse);
        else groups.push([verse]);
      }
      for(const group of groups){
        if(!group.some(verse=>includedNotes(verse).length))continue;
        const printed=group.filter(verse=>(options.original&&verse.original)||(options.translation&&verse.translation));
        const range=refRange(group[0],group.at(-1)!);
        const anchors=group.filter(verse=>includedNotes(verse).length);
        for(const [index,verse] of printed.entries()){
          const notes:string[]=[];
          const original=options.original&&verse.original?`<p class="original" lang="${language}" dir="${direction}">${escapePrint(verse.original)}</p>`:"";
          const translation=options.translation&&verse.translation?`<p lang="en" dir="ltr">${formatter(verse.footnotes,notes)(verse.translation)}</p>`:"";
          const first=index===0,last=index===printed.length-1;
          const header=first?`<p class="inline-passage-ref"><span class="inline-quote-mark" aria-hidden="true">“</span> <strong>${isolatedText(chapter.book.title)} ${escapePrint(range)}</strong></p>`:"";
          blocks.push({html:`<blockquote class="inline-passage${first?" inline-passage-start":""}${last?" inline-passage-end":""}">${header}<div class="inline-passage-verse"><span class="verse-number">${escapePrint(verse.label)}</span><div class="scripture">${original}${translation}</div></div></blockquote>`,notes,verse:verse.label,...(last?{keepWithNext:true}:{})});
        }
        for(const verse of group){
          const verseNotes=includedNotes(verse);
          if(!verseNotes.length)continue;
          if(printed.length===0)blocks.push({html:`<h4 class="inline-commentary-reference">${isolatedText(chapter.book.title)} ${escapePrint(ref(verse))}</h4>`,notes:[],verse:verse.label,keepWithNext:true});
          for(const note of verseNotes){
            const parts=prose(note.body,note.body_doc,note.commentary_footnotes??[]);
            const label=note.lemma||note.title;
            const end=group.find(candidate=>candidate.sourceId!==undefined&&candidate.sourceId===note.end_verse_id);
            const noteRange=refRange(verse,end??verse);
            const span=anchors.length>1||noteRange!==range?`<span class="inline-note-range">${escapePrint(noteRange)} </span>`:"";
            const prefix=label?`<span class="inline-commentary-label"><strong>${isolatedText(label)}</strong> — </span>`:"";
            for(const [index,part] of parts.entries())blocks.push({...part,verse:verse.label,html:`<div class="commentary inline-commentary${note.kind==="sidenote"?" sidenote":""}">${index===0?span+prefix:""}${part.html}</div>`});
          }
        }
      }
    }else for (const verse of chapter.verses) {
      const notes: string[] = [];
      const original = options.original && verse.original ? `<p class="original" lang="${language}" dir="${direction}">${escapePrint(verse.original)}</p>` : "";
      const english = options.translation && verse.translation ? `<p lang="en" dir="ltr">${formatter(verse.footnotes, notes)(verse.translation)}</p>` : "";
      if (original || english) {
        if(studyFacing){
          const marker='<sup class="study-verse-num">'+escapePrint(verse.label)+'</sup> ';
          studyRows.push({
            left:{html:'<span class="study-verse">'+marker+english.replace(/^<p[^>]*>|<\/p>$/gu,"")+'</span>',notes,verse:verse.label},
            right:{html:'<span class="study-verse">'+marker+escapePrint(verse.original)+'</span>',notes:[],verse:verse.label},
            commentary:[],
          });
        }else if (facing) {
          // Translation footnotes are shared across the spread. The translation
          // keeps its inline references; the original page points to the same
          // notes from the verse label without modifying the original text.
          const cues = notes.map((_, i) => `<sup data-note="${i}"></sup>`).join("");
          addFacing(
            {html:verseHtml(verse.label,original,false,cues),notes,verse:verse.label},
            {html:verseHtml(verse.label,english),notes,verse:verse.label},
            verse.label,
          );
        } else blocks.push({html:verseHtml(verse.label,original+english,layout==="parallel"&&Boolean(original&&english)),notes,verse:verse.label});
      }
      if (!options.commentary) continue;
      const verseNotes = options.sidenotes ? verse.notes : verse.notes.filter(note => note.kind !== "sidenote");
      if (!verseNotes.length) continue;
      const label = `${seenNotes.has(chapter.book.id) ? "" : chapter.book.title + " "}${verse.reference ?? `${chapter.number}:${verse.label}`}`;
      seenNotes.add(chapter.book.id);
      addCommentary({html:`<h4 class="reference">${escapePrint(label)}</h4>`,notes:[],verse:verse.label});
      for (const note of verseNotes) {
        const parts = prose(note.body, note.body_doc, note.commentary_footnotes ?? []);
        const label = note.lemma || note.title;
        const prefix = label ? `<strong>${isolatedText(label)}</strong>` : note.kind === "note" ? "□" : "";
        for (const [index, part] of parts.entries()) {
          addCommentary({...part,verse:verse.label,html:`<div class="commentary${note.kind === "sidenote" ? " sidenote" : ""}${studyFacing&&note.kind==="callout"?" study-callout":""}">${index === 0 && prefix ? `<span>${prefix}</span>` : ""}${part.html}</div>`});
        }
      }
    }
    // Articles at the end: on the chapter's own last page, or on pages after it when articles or languages have their own.
    const closing: PrintSection[] = [];
    for (const group of chapter.endArticles ?? []) {
      const tocArticles:NonNullable<PrintSection["tocArticles"]>=[];
      const apart = separate || facing;
      const articles = articleGroup(group.title, group.articles, group.scope === "book" ? "Book afterword" : group.scope === "chapter" ? "Chapter afterword" : "Portion afterword", apart, tocArticles, nextArticleMark);
      if (!articles.length) continue;
      if (apart) { closing.push({title:group.title, folio:"arabic", startOnRecto:false, blocks:articles, tocArticles}); hasStandaloneArticles = true; }
      else { blocks.push(...articles); chapterTocArticles.push(...tocArticles); }
    }
    // An articles-only chapter does not need an empty scripture page.
    if(studyFacing&&studyRows.length){
      for(const row of studyRows){
        if(row.commentary[0]?.html.startsWith('<h4 class="reference">')&&row.commentary[1]){
          const reference=row.commentary[0].html.replace(/^<h4 class="reference">|<\/h4>$/gu,"");
          row.commentary[1]={...row.commentary[1],html:row.commentary[1].html.replace(/^(<div class="commentary[^"]*">)/u,`$1<span class="study-reference">${reference} </span>`) };
          row.commentary.shift();
        }
      }
      if(blocks.length)sections.push({title:chapter.book.title,folio:"arabic",startOnRecto:false,chapter:chapter.number,blocks,tocArticles:chapterTocArticles});
      const opener=(label:string):PrintBlock=>({html:'<h1 class="study-chapter-heading"><span>'+escapePrint(chapter.book.title)+'</span> <strong>'+chapter.number+'</strong></h1><p class="facing-language">'+escapePrint(label)+'</p>',notes:[]});
      sections.push({title:chapter.book.title,folio:"arabic",startOnRecto:false,chapter:chapter.number,blocks:[],studyFacing:{opener:{left:opener("English translation"),right:opener("Original language")},rows:studyRows,flowing:true,originalLanguage:language,originalDirection:direction}});
    } else if (facing && rows.length) {
      // Article preludes are ordinary pages. Scripture starts on a true even/odd spread.
      const opener = (label:string):PrintBlock => ({html:`<h1>${title}</h1><p class="facing-language">${label}</p>`,notes:[]});
      if (blocks.length) sections.push({title:chapter.book.title, folio:"arabic",startOnRecto:false,chapter:chapter.number,blocks,tocArticles:chapterTocArticles});
      const left = opener(originalOnLeft?"Original language":"English translation");
      const right = opener(originalOnLeft?"English translation":"Original language");
      sections.push({title:chapter.book.title,folio:"arabic",startOnRecto:false,chapter:chapter.number,blocks:[],
        facing:{rows:[{left,right},...rows]}});
    } else if (blocks.length > (facing ? 0 : 1) || (!hasStandaloneArticles&&!inlinePassages)) {
      sections.push({title:chapter.book.title, folio:"arabic",startOnRecto:false,chapter:chapter.number,blocks:blocks.length?blocks:[heading],tocArticles:chapterTocArticles,...(inlinePassages?{inlinePassages:true}:{})});
    }
    sections.push(...closing);
  }
  {
    // No shared heading: these may be an afterword, an appendix or anything else the author names.
    const endings = (data.projectIntros ?? []).filter(article => article.at_end), tocArticles:NonNullable<PrintSection["tocArticles"]>=[];
    const blocks = articleGroup("", endings, "Afterword", true, tocArticles, nextArticleMark);
    if (blocks.length) sections.push({title:"Project articles", folio:"arabic", startOnRecto:true, blocks, tocArticles});
  }
  const research=data.researchAppendices??[];
  const heading=(tag:string,title:string)=>`<${tag}>${isolatedText(title)}</${tag}>`;
  const plain=(html:string):PrintBlock=>({html,notes:[]});
  return [...sections,...back.map(matter),
    ...research.map(row=>({title:row.title,folio:"arabic" as const,startOnRecto:!studyFacing,blocks:[plain(heading("h1",row.title)),...row.blocks.map(plain)]})),
    ...(research.length?[{title:"Map and timeline sources",folio:"arabic" as const,startOnRecto:false,blocks:[plain(heading("h1","Map and timeline sources")),
      ...research.flatMap(row=>row.sources.map((html,i)=>i?plain(html):{...plain(html),lead:heading("h3",row.title)}))]}]:[])];
}
